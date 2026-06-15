# TILV — Tokenized Invoice Liquidity Vault

[![Built on Mantle](https://img.shields.io/badge/Built%20on-Mantle-black)](https://mantle.xyz)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

> **RealFi platform enabling SMEs to tokenize invoices for instant liquidity while investors earn stable yields backed by real economic activity.**

## What is TILV

TILV (Tokenized Invoice Liquidity Vault) is a RealFi protocol built on Mantle Network (Ethereum L2). It solves a real problem in emerging markets: SMEs in Indonesia wait 30–90 days to collect on invoices while needing working capital now. TILV lets them tokenize unpaid invoices as NFTs and unlock immediate liquidity from investor-funded vaults — all within 24 hours, bypassing traditional bank financing entirely.

Two sides to the marketplace:

- **For SMEs**: Convert invoices to instant cash without traditional bank loans. Upload invoices, get AI-validated risk scores, mint them as NFTs, and receive advance funding
- **For Investors**: Deposit into risk-tiered vaults and earn 4–25% APY backed by real invoice repayments

The protocol is live on Mantle testnet. Frontend is Next.js. Backend is Node.js/Express. AI engine is Python/FastAPI. Contracts are Solidity.

## Tech Stack

- **Blockchain**: Mantle Network, Solidity 0.8.20, Hardhat
- **Backend**: Node.js, Express, TypeScript, MongoDB, Redis
- **Frontend**: Next.js 14, React 18, Tailwind CSS, Wagmi, RainbowKit
- **AI/ML**: Python, FastAPI, Tesseract OCR
- **DevOps**: Docker, Docker Compose

## Project Structure

```
TILV---Mantle/
├── contracts/          # Solidity smart contracts (src/) + tests (test/)
│   ├── VaultManager.sol
│   ├── InvoiceNFT.sol
│   ├── RiskEngine.sol
│   ├── AgentController.sol
│   ├── EmergencyPause.sol
│   └── IdentityRegistry.sol + ReputationRegistry.sol + ValidationRegistry.sol
├── backend/            # Node.js/Express API (src/)
├── frontend/           # Next.js app (app/, components/)
├── ai-engine/          # Python FastAPI + yield optimizer
├── docker/             # Docker Compose + Caddy reverse proxy
├── public/             # Static files (agent registration, banner)
└── scripts/            # Setup automation
```

## Live on Mantle Testnet

| Contract | Address |
|----------|---------|
| InvoiceNFT | `0xC7af423cB2B4E7F1095a7229CB1cd765BD02711B` |
| RiskEngine | `0x7fad201FE34F0e0c55f44B75Ac482f76d77379DD` |
| VaultManager | `0xd917C2A5B9340876844c63a5b31E74d6Fb00956d` |
| AgentController | `0x2B9B8E683C02355B531f5083696dea68637a53E9` |
| IdentityRegistry | `0x8CE7B238241d6D6bCDBeC9b80200E3195f9E5ADE` |
| ReputationRegistry | `0xc8852aE2A1C74f7294C2A8a95140E8b3B945AB5B` |
| ValidationRegistry | `0x0D85acea4D717f1bd9B28e4383a431B10e45Bc3e` |
| USDT | `0x201EBa5CC46D216Ce6DC03F6a759e8E766e956aE` |
| Agent Signer | `0xe26307aB015E58D45C35582DE6F5fF1868D790cA` |

## Security

All critical functions are protected by:
- ReentrancyGuard
- AccessControl (role-based)
- Emergency pause/shutdown
- Slippage protection on withdrawals
- On-chain proposal hash verification
- Wallet signature verification on AI engine

---

## Vault Structure

Three tiers stratify risk like tranches:

| Tier     | Risk Score | APY Range | Advance Rate |
|----------|------------|-----------|--------------|
| Prime    | 0–30       | 4–6%      | 80%          |
| Growth   | 31–60      | 8–12%     | 75%          |
| Emerging | 61–100     | 15–25%    | 70%          |

Demo risk scores used: Prime=15, Growth=45, Emerging=80.

Tier constants in code: `PRIME = 0`, `GROWTH = 1`, `EMERGING = 2`

---

## Existing Contract Architecture

| Contract          | Responsibility                                              |
|-------------------|-------------------------------------------------------------|
| `InvoiceNFT.sol`  | Mints invoice NFTs, stores metadata and risk scores        |
| `VaultManager.sol`| Manages three vault tiers, handles deposits and rebalancing|
| `RiskEngine.sol`  | Stores and exposes average risk scores per vault tier      |

Do not modify these existing contracts. All new logic layers on top.

---

## New Integration: ERC-8004 Autonomous Yield Optimizer

This hackathon extends TILV with an autonomous AI agent that optimizes yield across the three vaults using ERC-8004 (Trustless Agents standard). The agent has a verifiable on-chain identity, its decisions are validated before execution, and outcomes are recorded as reputation feedback.

### New Files to Integrate

#### 1. `contracts/AgentController.sol`
The core new contract. Sits between ERC-8004 registries and the existing VaultManager.

Responsibilities:
- Registers the yield optimizer as an ERC-8004 agent (ERC-721 identity NFT)
- Accepts rebalancing proposals from the off-chain Python agent
- Submits each proposal to the ERC-8004 Validation Registry before execution
- Executes approved proposals by calling `VaultManager.rebalance()`
- Writes yield outcomes back to the ERC-8004 Reputation Registry as feedback

Key interfaces it depends on:
- `IERC8004Identity` — identity registry, mints agent NFT on first deploy
- `IERC8004Reputation` — reputation registry, records yield delta after each rebalance
- `IERC8004Validation` — validation registry, gates execution behind on-chain approval
- `IVaultManager` — existing contract, calls `rebalance()` and `getVaultState()`
- `IRiskEngine` — existing contract, reads `getAverageRiskScore()` per tier

Safety parameters (all owner-configurable):
- `maxRebalanceBps` — max 20% of total liquidity per transaction
- `cooldownPeriod` — 6 hours between rebalances
- `validationTimeout` — 30 minutes for validator to respond
- `paused` — emergency stop controlled by owner

Deploy order:
1. Deploy `AgentController.sol` with registry and vault addresses
2. Call `registerAgent(agentURI)` once to mint the ERC-721 agent identity
3. Grant `AGENT_ROLE` on `VaultManager` to `AgentController` address
4. Set `agentSigner` to the Python agent's wallet address

#### 2. `ai-engine/yield_optimizer.py`
New Python service inside the existing `ai-engine/` folder. Runs as a background process alongside the existing FastAPI risk scoring service.

Responsibilities:
- Polls vault state every `POLL_INTERVAL` seconds (default 1 hour) via `getVaultSnapshot()`
- Computes risk-adjusted APY differentials across the three tiers
- Identifies the best liquidity reallocation that exceeds `MIN_YIELD_DELTA_BPS` (default 50 bps)
- Signs and submits proposals to `AgentController.submitProposal()`
- Polls the ERC-8004 Validation Registry for a response
- Calls `AgentController.executeProposal()` once validation passes
- Logs all outcomes for off-chain monitoring

Required environment variables (add to existing `.env`):
```
RPC_URL=https://rpc.testnet.mantle.xyz
AGENT_PRIVATE_KEY=0x...
AGENT_CONTROLLER=0x...
VALIDATION_REGISTRY=0x...
POLL_INTERVAL=3600
MIN_YIELD_DELTA_BPS=50
```

Install new dependency:
```
pip install schedule
```

Run alongside existing ai-engine:
```
python yield_optimizer.py
```

#### 3. `public/agent_registration.json`
ERC-8004 identity file for the agent. Upload to IPFS and use the resulting CID as the `agentURI` when calling `registerAgent()`.

Before uploading, replace:
- `{IDENTITY_REGISTRY_ADDRESS}` with the deployed Identity Registry address on Mantle testnet
- `"agentId": null` with the actual tokenId returned after registration

---

## ERC-8004 Registry Addresses

ERC-8004 is a draft standard (as of May 2026). No official singleton exists on Mantle testnet yet. Deploy your own instances of the three registries from the reference implementation at:

https://eips.ethereum.org/EIPS/eip-8004

Deploy order for registries:
1. Deploy `IdentityRegistry.sol`
2. Deploy `ReputationRegistry.sol`, call `initialize(identityRegistryAddress)`
3. Deploy `ValidationRegistry.sol`, call `initialize(identityRegistryAddress)`

For hackathon purposes, a simple pass-through `MockValidator.sol` can be used as the `validatorAddress` — it accepts all proposals with `response = 100`. This lets you demo the full flow without a real zkML or TEE validator.

---

## Integration Touchpoints Summary

| Existing File         | Change Required                                              |
|-----------------------|--------------------------------------------------------------|
| `VaultManager.sol`    | Grant `AGENT_ROLE` to `AgentController` address             |
| `ai-engine/.env`      | Add 5 new environment variables                             |
| `ai-engine/` folder   | Add `yield_optimizer.py` as a new background service        |
| `contracts/` folder   | Add `AgentController.sol`                                   |
| `public/` folder      | Add `agent_registration.json`, upload to IPFS               |
| `hardhat.config.js`   | No changes needed                                           |
| Frontend (Next.js)    | Optional: add agent dashboard page to visualize reputation  |

---

## Key Design Decisions

- Existing contracts are untouched. `AgentController` wraps them non-destructively.
- The Python agent is stateless — all state lives on-chain. Safe to restart anytime.
- Reputation feedback uses `tag1: "tradingYield"` and `tag2: "week"` matching the ERC-8004 spec examples for yield tracking.
- The proposal hash is `keccak256(abi.encode(fromTier, toTier, amount, blockNumber))` — deterministic and replay-safe.
- Validation threshold is set at 70/100 to allow partial confidence scores from future zkML validators.

---

## Demo Mode (Frontend)

The frontend supports a demo mode that bypasses wallet requirements and uses mock data — useful for presentations, hackathon demos, or development without a live Mantle connection.

### How It Works

Set `NEXT_PUBLIC_DEMO_MODE=true` in `frontend/.env.local`.

When active:

| Component | Behaviour |
|-----------|-----------|
| `WalletGate` | Renders children immediately; no wallet required |
| `VaultCard` | Displays mock TVL, utilization, and APY from `demoData.ts`; wagmi hooks are disabled (`enabled: !isDemoMode`); deposit triggers a simulated 800ms delay and updates local state |
| `PortfolioSummary` | Aggregates demo position data from the parent `InvestorDashboard` state |
| Page heading | Shows a `DEMO` badge next to the title |

### Mock Data (`frontend/lib/demoData.ts`)

| Tier | TVL | Utilization | APY | Min Deposit |
|------|-----|------------|-----|-------------|
| Prime | $1.85M | 58% | 5.2% | $10 |
| Growth | $720K | 67% | 10.8% | $10 |
| Emerging | $340K | 52% | 18.5% | $10 |

Advance rates match the vault tiers: 80% (Prime), 75% (Growth), 70% (Emerging).

### Files Changed

- `frontend/lib/demoData.ts` — new, mock data and `createDemoPosition` helper
- `frontend/.env.local` — added `NEXT_PUBLIC_DEMO_MODE=true`
- `frontend/components/ui/WalletGate.tsx` — early return skips wallet gate in demo mode
- `frontend/app/investor/page.tsx` — wagmi hooks disabled in demo mode, mock data as fallback, deposits simulated locally, DEMO badge in heading

---

## Quick Start

### Prerequisites
- Node.js 18+, Python 3.9+, Docker
- MetaMask with Mantle network
- Tesseract OCR

### Run Locally

```bash
# Install all dependencies
npm run install:all

# Set up environment variables
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
# Fill in the values

# Start with Docker
npm run docker:up
```

### Access
- HTTPS app via Caddy: https://localhost
- Frontend direct port: http://localhost:3000
- Backend API direct port: http://localhost:3001
- AI Engine direct port: http://localhost:5000

### Docker TLS

Docker Compose includes a Caddy reverse proxy on ports 80 and 443. For local development, `CADDY_SITE_ADDRESS=localhost` uses Caddy's local TLS certificate.
For a public deployment, set `CADDY_SITE_ADDRESS` and `CORS_ORIGIN` to your HTTPS domain in `docker/.env`, point DNS at the server, and make sure ports 80 and 443 are reachable. Caddy will request and renew Let's Encrypt certificates automatically.

## Contract Details

### InvoiceNFT
ERC-721 token for invoice lifecycle: PENDING → VALIDATED → FUNDED → PAID/DEFAULTED/CANCELLED. Uses OpenZeppelin v4.9 with AccessControl.

### RiskEngine
On-chain risk scoring with authorized oracles. Stores assessments, tracks tier averages, and enforces validity periods.

### AgentController
Manages the yield optimization agent via ERC-8004 interaction. Handles proposal submission, on-chain validation, and execution with cooldown and safety limits.

## Development

```bash
# Compile contracts
cd contracts && npx hardhat compile

# Run all tests
npm run test:all

# Test specific contract
cd contracts && npx hardhat test test/VaultManager.test.js

# Backend dev
cd backend && npm run dev

# Frontend dev
cd frontend && npm run dev
```

## Deployment

### Mainnet

```bash
cd contracts
npx hardhat run scripts/deploy.ts --network mantleMainnet
npx hardhat verify --network mantleMainnet <address>
```

### Testnet

```bash
cd contracts
npm run deploy:testnet
npm run verify:testnet
```

---

## Out of Scope for This Hackathon

- Production zkML or TEE validator (use MockValidator)
- IPFS pinning service (use data URIs for registration file)
- Frontend agent dashboard (optional stretch goal)
- Multi-agent coordination (single optimizer agent only)

## Collaborators

- [@RustyRustacle](https://github.com/RustyRustacle)
- [@aryahaikakusuma](https://github.com/aryahaikakusuma)

## License

MIT
