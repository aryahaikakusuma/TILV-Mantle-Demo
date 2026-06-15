'use client'

import { useCallback, useState } from 'react'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { WalletGate } from '@/components/ui/WalletGate'
import { Coins, Zap, ShieldAlert, ArrowUpRight, Loader2, Bug } from 'lucide-react'
import { useReadContract, useWriteContract, useAccount } from 'wagmi'
import { ConnectButton } from '@rainbow-me/rainbowkit'
import { VAULT_MANAGER_ABI } from '@/lib/vaultManager.abi'
import { formatUnits, parseUnits } from 'viem'
import { isDemoMode, DEMO_VAULT_STATES, DEMO_VAULT_DETAILS, createDemoPosition, DEMO_DEFAULT_DEPOSITS } from '@/lib/demoData'

const VAULT_MANAGER_ADDRESS = process.env.NEXT_PUBLIC_VAULT_MANAGER_ADDRESS as `0x${string}`
const STABLECOIN_DECIMALS = 6

const VAULT_META = [
  { name: 'Prime Vault', risk: 'Low Risk', color: 'text-blue-400', bg: 'bg-blue-400/10', icon: <ShieldAlert className="w-6 h-6 text-blue-400" /> },
  { name: 'Growth Vault', risk: 'Medium Risk', color: 'text-mantle-green', bg: 'bg-mantle-green/10', icon: <Zap className="w-6 h-6 text-mantle-green" /> },
  { name: 'Emerging Vault', risk: 'High Risk', color: 'text-purple-400', bg: 'bg-purple-400/10', icon: <ArrowUpRight className="w-6 h-6 text-purple-400" /> },
]

function formatCurrency(value: bigint, decimals: number): string {
  const formatted = formatUnits(value, decimals)
  const num = parseFloat(formatted)
  if (num >= 1_000_000) return `$${(num / 1_000_000).toFixed(2)}M`
  if (num >= 1_000) return `$${(num / 1_000).toFixed(2)}K`
  return `$${num.toFixed(2)}`
}

function VaultCard({ index, demoDeposit, onDemoDeposit, onDemoWithdraw }: { index: number; demoDeposit?: bigint; onDemoDeposit?: (amount: bigint) => void; onDemoWithdraw?: (amount: bigint) => void }) {
  const meta = VAULT_META[index]
  const { address } = useAccount()
  const [depositAmount, setDepositAmount] = useState('')
  const [isDepositing, setIsDepositing] = useState(false)
  const [depositError, setDepositError] = useState('')
  const [withdrawAmount, setWithdrawAmount] = useState('')
  const [isWithdrawing, setIsWithdrawing] = useState(false)
  const [withdrawError, setWithdrawError] = useState('')

  const vaultStateResult = useReadContract({
    address: VAULT_MANAGER_ADDRESS,
    abi: VAULT_MANAGER_ABI,
    functionName: 'getVaultState',
    args: [index],
    query: { enabled: !!VAULT_MANAGER_ADDRESS && !isDemoMode },
  })

  const vaultResult = useReadContract({
    address: VAULT_MANAGER_ADDRESS,
    abi: VAULT_MANAGER_ABI,
    functionName: 'getVault',
    args: [index],
    query: { enabled: !!VAULT_MANAGER_ADDRESS && !isDemoMode },
  })

  const positionResult = useReadContract({
    address: VAULT_MANAGER_ADDRESS,
    abi: VAULT_MANAGER_ABI,
    functionName: 'getPosition',
    args: [index, address ?? '0x0'],
    query: { enabled: !!VAULT_MANAGER_ADDRESS && !!address && !isDemoMode },
  })

  const { writeContractAsync } = useWriteContract()

  const Z = BigInt(0)
  const vaultState = isDemoMode ? DEMO_VAULT_STATES[index] : (vaultStateResult.data ?? [Z, Z, Z])
  const vault = isDemoMode ? DEMO_VAULT_DETAILS[index] : (vaultResult.data ?? [0, Z, Z, Z, Z, Z, Z, Z, false])
  const demoPos = isDemoMode && (demoDeposit ?? Z) > Z ? createDemoPosition(demoDeposit) : [Z, Z, Z, Z] as const
  const ownPosition = isDemoMode ? demoPos : (positionResult.data ?? [Z, Z, Z, Z])

  const tvl = vaultState[0]
  const utilization = vaultState[1]
  const rawApy = vaultState[2]
  const apyPercent = rawApy ? (Number(rawApy) / 100).toFixed(1) : '0.0'
  const tvlFormatted = formatCurrency(tvl, STABLECOIN_DECIMALS)
  const myDeposits = ownPosition[0]
  const myReturns = ownPosition[3]
  const minDeposit = vault[5]

  const handleDeposit = useCallback(async () => {
    setDepositError('')
    if (!depositAmount) return

    if (!address) return

    setIsDepositing(true)
    try {
      const amount = parseUnits(depositAmount.replace(/,/g, ''), STABLECOIN_DECIMALS)

      await writeContractAsync({
        address: VAULT_MANAGER_ADDRESS,
        abi: VAULT_MANAGER_ABI,
        functionName: 'deposit',
        args: [index, amount, BigInt(0)],
        gas: BigInt(500000),
      })
      setDepositAmount('')

      if (isDemoMode) {
        onDemoDeposit?.(amount)
      }

      await vaultStateResult.refetch()
      await positionResult.refetch()
    } catch (e) {
      console.error('Deposit failed:', e)
      setDepositError(e instanceof Error ? e.message : 'Transaction failed')
    } finally {
      setIsDepositing(false)
    }
  }, [depositAmount, address, index, isDemoMode, writeContractAsync, vaultStateResult.refetch, positionResult.refetch, onDemoDeposit])

  const handleWithdraw = useCallback(async () => {
    setWithdrawError('')
    if (!withdrawAmount || !address) return

    setIsWithdrawing(true)
    try {
      const amount = parseUnits(withdrawAmount.replace(/,/g, ''), STABLECOIN_DECIMALS)

      const totalDeposits = vault[1]
      const totalReturns = vault[3]
      const totalBadDebt = vault[4]
      const totalValue = totalDeposits + totalReturns - totalBadDebt
      const shares = totalDeposits > 0 && totalValue > 0
        ? (amount * totalDeposits) / totalValue
        : amount

      await writeContractAsync({
        address: VAULT_MANAGER_ADDRESS,
        abi: VAULT_MANAGER_ABI,
        functionName: 'withdraw',
        args: [index, shares, BigInt(0)],
        gas: BigInt(500000),
      })
      setWithdrawAmount('')

      if (isDemoMode) {
        onDemoWithdraw?.(amount)
      }

      await vaultStateResult.refetch()
      await positionResult.refetch()
    } catch (e) {
      console.error('Withdraw failed:', e)
      setWithdrawError(e instanceof Error ? e.message : 'Transaction failed')
    } finally {
      setIsWithdrawing(false)
    }
  }, [withdrawAmount, address, index, isDemoMode, writeContractAsync, vaultStateResult.refetch, positionResult.refetch, onDemoWithdraw, vault])

  return (
    <Card className="h-full flex flex-col border border-white/10 hover:border-mantle-green/20 transition-all">
      <div className="flex justify-between items-start mb-6">
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${meta.bg}`}>
          {meta.icon}
        </div>
        <div className="text-right">
          <div className={`text-2xl font-bold ${apyPercent !== '0.0' ? meta.color : 'text-gray-500'}`}>
            {apyPercent !== '0.0' ? `${apyPercent}%` : '—'}
          </div>
          <div className="text-xs text-gray-500 uppercase tracking-wider">Fixed APY</div>
        </div>
      </div>

      <h3 className="text-xl font-bold text-white mb-1">{meta.name}</h3>
      <p className="text-sm text-gray-400 mb-4">{meta.risk}</p>

      <div className="space-y-3 mb-4">
        <div className="flex justify-between text-sm">
          <span className="text-gray-400">TVL</span>
          <span className="font-medium text-white">{tvlFormatted}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-gray-400">Utilization</span>
          <span className="font-medium text-white">{utilization ? `${(Number(utilization) / 100).toFixed(1)}%` : '0%'}</span>
        </div>
        {(address || isDemoMode) && myDeposits > BigInt(0) && (
          <>
            <div className="flex justify-between text-sm">
              <span className="text-gray-400">My Deposit</span>
              <span className="font-medium text-white">{formatCurrency(myDeposits, STABLECOIN_DECIMALS)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-400">My Returns</span>
              <span className="font-medium text-mantle-green">+{formatCurrency(myReturns, STABLECOIN_DECIMALS)}</span>
            </div>
          </>
        )}
      </div>

      <div className="mt-auto space-y-3">
        {isDemoMode && !address ? (
          <ConnectButton />
        ) : (
          <div className="flex gap-2">
            <input
              type="text"
              inputMode="numeric"
              placeholder={minDeposit ? `Min ${formatCurrency(minDeposit, STABLECOIN_DECIMALS)}` : 'Amount'}
              value={depositAmount}
              onChange={(e) => setDepositAmount(e.target.value.replace(/[^0-9,]/g, ''))}
              className="flex-1 bg-mantle-darker border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-mantle-green"
            />
            <Button
              size="sm"
              onClick={handleDeposit}
              disabled={isDepositing || !depositAmount}
            >
              {isDepositing ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Deposit'}
            </Button>
          </div>
        )}
        {depositError && (
          <p className="text-xs text-red-400 break-words">{depositError}</p>
        )}

        {(address || isDemoMode) && myDeposits > BigInt(0) && (
          <div className="border-t border-white/5 pt-3 space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                placeholder="Withdraw amount"
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value.replace(/[^0-9,]/g, ''))}
                className="flex-1 bg-mantle-darker border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-red-400"
              />
              <Button
                size="sm"
                variant="outline"
                onClick={handleWithdraw}
                disabled={isWithdrawing || !withdrawAmount}
              >
                {isWithdrawing ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Withdraw'}
              </Button>
            </div>
            {withdrawError && (
              <p className="text-xs text-red-400 break-words">{withdrawError}</p>
            )}
          </div>
        )}
      </div>
    </Card>
  )
}

function PortfolioSummary({ demoPositions }: { demoPositions?: [bigint, bigint, bigint, bigint][] }) {
  const { address } = useAccount()

  const primeResult = useReadContract({
    address: VAULT_MANAGER_ADDRESS,
    abi: VAULT_MANAGER_ABI,
    functionName: 'getPosition',
    args: [0, address ?? '0x0'],
    query: { enabled: !!VAULT_MANAGER_ADDRESS && !!address && !isDemoMode },
  })

  const growthResult = useReadContract({
    address: VAULT_MANAGER_ADDRESS,
    abi: VAULT_MANAGER_ABI,
    functionName: 'getPosition',
    args: [1, address ?? '0x0'],
    query: { enabled: !!VAULT_MANAGER_ADDRESS && !!address && !isDemoMode },
  })

  const emergingResult = useReadContract({
    address: VAULT_MANAGER_ADDRESS,
    abi: VAULT_MANAGER_ABI,
    functionName: 'getPosition',
    args: [2, address ?? '0x0'],
    query: { enabled: !!VAULT_MANAGER_ADDRESS && !!address && !isDemoMode },
  })

  const defaultPos = [BigInt(0), BigInt(0), BigInt(0), BigInt(0)] as const
  const positions = isDemoMode
    ? (demoPositions ?? [defaultPos, defaultPos, defaultPos])
    : [
        primeResult.data ?? defaultPos,
        growthResult.data ?? defaultPos,
        emergingResult.data ?? defaultPos,
      ]

  const totalDeposited = positions.reduce((s, p) => s + p[0], BigInt(0))
  const totalYield = positions.reduce((s, p) => s + p[3], BigInt(0))

  return (
    <Card className="flex items-center gap-6 p-4 max-w-sm w-full">
      <div>
        <div className="text-sm text-gray-400">Your Total Portfolio</div>
        <div className="text-2xl font-bold text-white">
          {formatCurrency(totalDeposited, STABLECOIN_DECIMALS)}
        </div>
      </div>
      <div className="w-px h-10 bg-white/10" />
      <div>
        <div className="text-sm text-gray-400">Est. Yield Earned</div>
        <div className="text-lg font-bold text-mantle-green">
          +{formatCurrency(totalYield, STABLECOIN_DECIMALS)}
        </div>
      </div>
    </Card>
  )
}

export default function InvestorDashboard() {
  const [demoDeposits, setDemoDeposits] = useState<[bigint, bigint, bigint]>([...DEMO_DEFAULT_DEPOSITS])

  const updateDemoDeposit = useCallback((tier: number, amount: bigint) => {
    setDemoDeposits((prev) => {
      const next = [...prev] as [bigint, bigint, bigint]
      next[tier] += amount
      return next
    })
  }, [])

  const updateDemoWithdraw = useCallback((tier: number, amount: bigint) => {
    setDemoDeposits((prev) => {
      const next = [...prev] as [bigint, bigint, bigint]
      next[tier] = next[tier] >= amount ? next[tier] - amount : BigInt(0)
      return next
    })
  }, [])

  const Z = BigInt(0)
  const demoPositions = demoDeposits.map((d) =>
    d > Z ? createDemoPosition(d) : [Z, Z, Z, Z]
  ) as [bigint, bigint, bigint, bigint][]

  return (
    <WalletGate>
      <div className="max-w-7xl mx-auto px-6 py-12">
        <div className="mb-12 flex flex-col md:flex-row justify-between md:items-end gap-6">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-mantle">Investor Vaults</h1>
              {isDemoMode && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-400/10 text-amber-400 border border-amber-400/20">
                  <Bug className="w-3 h-3" />
                  DEMO
                </span>
              )}
            </div>
            <p className="text-gray-400 mt-2">Earn stable yields by funding real invoices</p>
          </div>
          <PortfolioSummary demoPositions={demoPositions} />
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[0, 1, 2].map((i) => (
            <div key={VAULT_META[i].name}>
              <VaultCard
                index={i}
                demoDeposit={demoDeposits[i]}
                onDemoDeposit={(amount) => updateDemoDeposit(i, amount)}
                onDemoWithdraw={(amount) => updateDemoWithdraw(i, amount)}
              />
            </div>
          ))}
        </div>
      </div>
    </WalletGate>
  )
}
