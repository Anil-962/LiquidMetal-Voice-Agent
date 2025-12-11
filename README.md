
# 💧 LiquidMetal Raindrop Platform v4.0

**The Planet-Scale Voice AI Cloud**

Raindrop is an enterprise-grade, multi-region Voice AI platform designed for sub-500ms latency, autonomous reasoning, and global scale.

## 🚀 Key Features

1.  **Distributed Cloud**: Active-Active deployment across Vultr US/EU regions.
2.  **Agent Swarm**: 8 specialized agents (Meta, Planning, Safety, etc.) working in parallel.
3.  **SmartMemory Core**: Semantic + Episodic memory with Vultr vector storage.
4.  **Offline-First**: WASM-based inference for edge devices (Mobile/IoT).
5.  **Billing OS**: Integrated Stripe metering for usage-based pricing.

## 🏗️ Architecture

```ascii
[Mobile/Web Client] <--(WS/WASM)--> [Global Load Balancer]
                                          |
        +------------------+--------------+--------------+
        |                  |                             |
  [US Region]         [EU Region]                  [APAC Region]
        |                  |                             |
   [Gateway]          [Gateway]                     [Gateway]
        |                  |                             |
 [Orchestrator]     [Orchestrator]                [Orchestrator]
        |
    +---+---+---+---+
    |   |   |   |   |
  [Inf][Mem][Doc][Bil]  <-- Microservices
```

## 🛠️ Microservices

| Service | Role | Tech Stack |
| :--- | :--- | :--- |
| **Gateway** | WebSocket Mgmt | Node.js, WS, Redis |
| **Orchestrator** | Agent Routing | Node.js, LangChain logic |
| **Inference** | LLM/TTS/STT | Vultr GPU, ElevenLabs |
| **Memory** | Vector Storage | Postgres pgvector |
| **Billing** | Usage Metering | Stripe, TimescaleDB |

## 📦 Deployment

### Prerequisites
*   Terraform 1.5+
*   Docker & Kubernetes (kubectl)
*   Vultr Account

### Quick Start
```bash
# 1. Provision Infrastructure
cd terraform
terraform init
terraform apply

# 2. Deploy Stack
kubectl apply -f k8s/rain-stack.yaml

# 3. Start Local Dev
npm install
npm run dev
```

## 📊 Monitoring
Access Grafana dashboards at `https://monitor.raindrop.io` (Default: admin/admin).
