export const isDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE === 'true'

const Z = BigInt(0)
const USD = BigInt(1_000_000)

const BI = (n: number): bigint => BigInt(n)

const AMOUNTS = [
  { tvl: 1850000, util: 5800, apy: 520, riskScore: 15, advanceRate: 8000, minDep: 10 },
  { tvl: 720000,  util: 6700, apy: 1080, riskScore: 45, advanceRate: 7500, minDep: 10 },
  { tvl: 340000,  util: 5200, apy: 1850, riskScore: 80, advanceRate: 7000, minDep: 10 },
] as const

export const DEMO_VAULT_STATES: Array<readonly [bigint, bigint, bigint]> =
  AMOUNTS.map((a) => [BI(a.tvl) * USD, BI(a.util), BI(a.apy)] as const)

export const DEMO_VAULT_DETAILS: Array<readonly [number, bigint, bigint, bigint, bigint, bigint, bigint, bigint, boolean]> =
  AMOUNTS.map((a, i) => [
    i,
    BI(a.tvl) * USD,
    BI(a.tvl) * BI(a.util) / BI(10000) * USD,
    Z,
    Z,
    BI(a.minDep) * USD,
    BI(a.riskScore),
    BI(a.advanceRate),
    true,
  ])

export function createDemoPosition(depositedAmount?: bigint): [bigint, bigint, bigint, bigint] {
  const d = depositedAmount ?? Z
  return [d, d, BI(Math.floor(Date.now() / 1000)), d * BI(5) / BI(100)]
}

export const DEMO_DEFAULT_DEPOSITS: [bigint, bigint, bigint] = [
  BI(40000) * USD,
  BI(37500) * USD,
  BI(35000) * USD,
]
