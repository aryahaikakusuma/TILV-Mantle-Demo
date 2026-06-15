import { getDefaultConfig, type Chain } from '@rainbow-me/rainbowkit'
import { http } from 'viem'
import { mantle, mantleSepoliaTestnet } from 'viem/chains'

const MANTLE_SEPOLIA_RPCS = [
  'https://rpc.sepolia.mantle.xyz',
  'https://mantle-sepolia.drpc.org',
]

const chains: [Chain, ...Chain[]] = process.env.NEXT_PUBLIC_MAINNET === 'true'
  ? [mantle as Chain]
  : [mantleSepoliaTestnet as unknown as Chain]

function getProjectId(): string {
  const id = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID
  if (!id && typeof window !== 'undefined') {
    console.warn('NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID is not set; using RainbowKit demo project id for local development')
    return 'YOUR_PROJECT_ID'
  }
  return id || 'YOUR_PROJECT_ID'
}

export const config = getDefaultConfig({
  appName: 'TILV',
  projectId: getProjectId(),
  chains,
  transports: {
    [chains[0].id]: http(MANTLE_SEPOLIA_RPCS[0]),
  },
  ssr: true,
})
