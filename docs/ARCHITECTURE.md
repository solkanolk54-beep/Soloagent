# African Ebola Surveillance & Intelligence Platform (AESIP)
## System Architecture & Engineering Specification

### 1. Executive Architectural Overview

AESIP is a federated, pan-African epidemiological intelligence and outbreak response platform designed to deliver sub-minute situational awareness from remote field clinics to national Ministries of Health (MoH), Africa CDC Regional Collaborating Centres (RCCs), and WHO AFRO.

The architecture balances **national data sovereignty** (PII and raw clinical telemetry stay within national tenant boundaries) with **cross-border epidemiological interoperability** (anonymized GeoJSON clusters, HL7 FHIR R4 bundles, and WHO IDSR alerts flow across regional hubs).

```mermaid
flowchart TB
    subgraph Edge["Field & District Edge (Offline-First)"]
        M["Mobile Field App (Flutter / SQLite + Outbox)"]
        C["District Clinic Web PWA (IndexedDB Queue)"]
    end

    subgraph Gateway["National Sovereign Gateway (Per Country Tenant)"]
        AG["API Gateway + OIDC/RBAC + mTLS"]
        ING["Ingestion & Delta Sync Service (Node.js / Express / TS)"]
        FHIR["HL7 FHIR R4 & WHO IDSR Normalizer"]
    end

    subgraph Core["Spatial & Event Core"]
        PG[("PostgreSQL 16 + PostGIS 3.4\n(Tenant-Partitioned + RLS)")]
        RED[("Redis Streams + Pub/Sub\n(Event Bus & Threshold Engine)")]
        GEO["GeoJSON Tile & Cluster Engine"]
    end

    subgraph Consumers["Response & Federation"]
        WS["WebSocket / SSE Alert Dispatcher"]
        SMS["SMS / USSD / WhatsApp Gateway"]
        CDC["Africa CDC & WHO AFRO Federation Hub\n(De-identified FHIR Bundles)"]
    end

    M -->|"Compressed Delta Batch (HTTPS / Gzip)"| AG
    C -->|"Sync-on-Reconnect"| AG
    AG --> ING
    ING -->|"Idempotent Upsert"| PG
    ING --> FHIR
    FHIR -->|"Validated Case Event"| RED
    RED -->|"Threshold Breach"| WS
    RED -->|"Low-Bandwidth Alert"| SMS
    PG --> GEO
    FHIR -->|"De-identified Aggregate"| CDC
```

---

### 2. Core Architectural Pillars

#### 2.1 High-Frequency Data Ingestion & GIS Pipeline
- **Dual Ingestion Surfaces**:
  - **REST (`/api/v1/fhir/Bundle`, `/api/v1/sync/outbox`)**: Accepts HL7 FHIR R4 `Bundle` payloads (`Patient`, `Observation`, `Condition`, `DiagnosticReport`) and compressed offline-first field delta batches.
  - **GraphQL (`/graphql`)**: Powers analytical queries for district/national dashboards, time-series epidemiological curves, and facility capacity lookups.
- **PostGIS Spatial Engine**:
  - Stores coordinates as `GEOGRAPHY(Point, 4326)` for accurate geodesic distance calculations across equatorial and southern African latitudes.
  - Uses `ST_ClusterDBSCAN` for dynamic outbreak hotspot detection and `ST_DWithin` for contact-tracing ring buffers (e.g., 5 km / 25 km containment perimeters) and cross-border proximity alerts.
  - Serves quantized `GeoJSON` and Vector Tiles (`MVT` via `ST_AsMVT`) so low-bandwidth web dashboards render thousands of reports smoothly.

#### 2.2 Interoperability, Standards & Multi-Tenant RBAC
- **Standards Compliance**:
  - **HL7 FHIR R4**: Canonical `Observation` (viral load / RT-PCR Ct value), `Condition` (ICD-11 `1D60.0` Ebola virus disease), `Location` (health facility hierarchy), and `Provenance` (device/clinician attribution).
  - **WHO IDSR (Integrated Disease Surveillance and Response)**: Immediate case-based notification triggers for Viral Hemorrhagic Fevers (VHF) where a single confirmed case constitutes an outbreak threshold breach.
- **Multi-Tenant Data Sovereignty**:
  - Row-Level Security (RLS) in PostgreSQL keyed by `tenant_country_iso` (e.g., `COD`, `UGA`, `GIN`, `SLE`).
  - **PII Isolation**: Patient names, national IDs, and exact household coordinates never leave the national tenant database; regional bodies (`Africa CDC`, `WHO AFRO`) receive district-centroid or 5 km jittered GeoJSON + anonymized case phenotypes.

#### 2.3 Real-Time Event-Driven Alerting
- **Pipeline**: Ingestion writes commit to Postgres + emit an event to **Redis Streams** (`aesip:stream:cases`) using the transactional outbox pattern.
- **Threshold Evaluation Engine**:
  - Evaluates WHO/MoH triggers in real time:
    1. `>= 1` laboratory-confirmed EVD case -> Immediate **Outbreak Alert**.
    2. `>= 3` epidemiologically linked suspect cases in 14 days within 15 km -> **Cluster Watch / Rapid Response**.
    3. Cross-border proximity (`<= 30 km` from international frontier) -> **PHEIC Cross-Border Escalation** to neighboring MoH + Africa CDC.
- **Delivery Channels**: WebSocket/SSE push to command dashboards, plus SMS/USSD fallback for field coordinators in 2G/3G zones.

#### 2.4 Offline-First Field Sync Protocol
- **Local Store**: SQLite (Flutter) / IndexedDB (PWA) with an append-only `sync_outbox` table.
- **Idempotency & Bandwidth Optimization**:
  - Every field record carries a deterministic `client_mutation_id` (UUIDv7) and `hlc_timestamp` (Hybrid Logical Clock).
  - Payloads are gzip-compressed (`Content-Encoding: gzip`) and chunked into max 64 KB frames so intermittent 2G connections can resume without restarting.
- **Conflict Resolution**:
  - Laboratory confirmation (`lab_status = CONFIRMED`) monotonically overrides `SUSPECT` regardless of arrival order.
  - Clinical symptom updates use field-level Last-Write-Wins (LWW) with clinician-role precedence over community health worker edits, preserving an immutable `audit_trail` record.

---

### 3. Reference PostgreSQL + PostGIS Schema

```sql
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE health_facilities (
    facility_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_country   CHAR(3) NOT NULL,
    name             TEXT NOT NULL,
    facility_type    TEXT NOT NULL CHECK (facility_type IN ('ETC', 'REFERENCE_LAB', 'PRIMARY_CLINIC', 'BORDER_POST')),
    geom             GEOGRAPHY(Point, 4326) NOT NULL,
    isolation_beds   INT NOT NULL DEFAULT 0,
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_facilities_geom ON health_facilities USING GIST (geom);

CREATE TABLE surveillance_cases (
    case_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_mut_id    UUID UNIQUE NOT NULL,
    tenant_country   CHAR(3) NOT NULL,
    district_code    TEXT NOT NULL,
    facility_id      UUID REFERENCES health_facilities(facility_id),
    classification   TEXT NOT NULL CHECK (classification IN ('SUSPECT', 'PROBABLE', 'CONFIRMED', 'DISCARDED')),
    outcome          TEXT NOT NULL CHECK (outcome IN ('ACTIVE', 'RECOVERED', 'DECEASED', 'UNKNOWN')),
    onset_date       DATE NOT NULL,
    reported_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    geom             GEOGRAPHY(Point, 4326) NOT NULL,
    fhir_bundle_ref  TEXT,
    sync_version     INT NOT NULL DEFAULT 1
);

CREATE INDEX idx_cases_geom ON surveillance_cases USING GIST (geom);
CREATE INDEX idx_cases_tenant_reported ON surveillance_cases (tenant_country, reported_at DESC);
```

---

### 4. Recommended Deployment Topology

- **Compute**: Containerized microservices (Docker / Kubernetes or Cloud Run) with regional deployment nodes in Nairobi, Johannesburg, Lagos, and Kinshasa to minimize latency and comply with national residency laws.
- **State**: Managed PostgreSQL 16 + PostGIS, Redis Cluster for streams/caching, and S3-compatible object storage for encrypted FHIR diagnostic attachments.
