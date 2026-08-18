# Botsea

The native NFT marketplace for BOT Chain.

Botsea is a non-custodial, creator-first NFT marketplace running on BOT Chain mainnet. The current release integrates Pixel Optimus as its first collection and provides live trading flows backed by a verified upgradeable marketplace contract.

## Live application

- Website: https://botsea.fun
- X: https://x.com/Botsea_ai
- BOT Chain: Chain ID `677`
- Marketplace proxy: [`0xb7c4e8eEC514868E19F7f328284295B8457965B7`](https://scan.botchain.ai/address/0xb7c4e8eEC514868E19F7f328284295B8457965B7)
- Initial collection: [`0xe2F25b46533C58f257A8D9f0C10Cec633A0a6592`](https://scan.botchain.ai/address/0xe2F25b46533C58f257A8D9f0C10Cec633A0a6592)

## Current features

- Fixed-price NFT listings and listing updates
- Collection-level approval and batch listing workflow
- Single-item purchases and atomic multi-item sweep
- Collection-wide offers
- Creator royalty settlement
- Configurable platform fee architecture
- Wallet portfolio and supported NFT ownership views
- Event-indexed marketplace activity
- Trait, price and rarity-oriented collection browsing
- System-aware light and dark themes

The contract architecture supports multiple ERC-721 collections, upgradeable marketplace logic and allowlisted settlement currencies. BOT is enabled in the current frontend; approved ERC-20 settlement is planned for a future interface release.

## Development

Requirements:

- Node.js `>=22.13.0`

```bash
npm install
npm run dev
```

Validation:

```bash
npm run lint
npm test
```

## Project structure

- `app/Botsea.tsx` - marketplace interface and BOT Chain interactions
- `app/globals.css` - responsive light/dark design system
- `public/collections/` - collection preview assets
- `public/brand/` - Botsea brand assets
- `public/social/` - marketplace tutorial images
- `tests/` - rendered application checks

## Network configuration

```text
Network: BOT Chain
Chain ID: 677
RPC: https://rpc.botchain.ai
Explorer: https://scan.botchain.ai
Native currency: BOT
```

## Status

Mainnet live. Additional BOT Chain collection onboarding, richer indexing, creator tooling and approved ERC-20 support are on the roadmap.
