"use client";

/* eslint-disable jsx-a11y/no-static-element-interactions */

import { useEffect, useMemo, useState } from "react";

const CHAIN = {
  id: "0x2a5",
  name: "BOT Chain",
  rpc: "https://rpc.botchain.ai",
  explorer: "https://scan.botchain.ai",
};
const MARKETPLACE = "0xb7c4e8eEC514868E19F7f328284295B8457965B7";
const MARKET_DEPLOYMENT_BLOCK = "0x13273d5";
const COLLECTION = {
  address: "0xe2F25b46533C58f257A8D9f0C10Cec633A0a6592",
  deploymentBlock: "0x12ee6f5",
  name: "Pixel Optimus",
  symbol: "PXOP",
  description: "10,000 cybernetic identities assembling on BOT Chain. Pixel-born machines, engineered for the open metaverse.",
};
const ZERO = "0x0000000000000000000000000000000000000000";
const SELECTORS = {
  totalSupply: "0x18160ddd",
  ownerOf: "0x6352211e",
  tokenUri: "0xc87b56dd",
  getListing: "0x88700d1c",
  createListing: "0x5bf7252f",
  updateListing: "0x9dbd908f",
  cancelListing: "0xb2ddee06",
  buyNative: "0x0bb0d660",
  sweepNative: "0x59b91c8d",
  setApprovalForAll: "0xa22cb465",
  isApprovedForAll: "0xe985e9c5",
  createCollectionOffer: "0xbd6772eb",
  cancelCollectionOffer: "0x9214be52",
  acceptCollectionOffer: "0xb3ccbd6a",
};
const TOPICS = {
  listingCreated: "0xd361dbdea480261fbc5a6487e87d654bd1cf021e8675e2c1477ab740ff79ff92",
  listingUpdated: "0x2389cef0167eded333a6770d4f919cda7f22e87a38a653c2d2bf3e3f0b909c6f",
  listingCancelled: "0xedbd6b1a11ab0923c4beb1989b86773c4bfedfbf7571d348f75477ddfaa73ef7",
  sale: "0xd4f583c88102cf2429d82d9ed2d82ae3ff3e0d1b435eb557fbc53e7d29cbdd53",
  offerCreated: "0x697d4d76167c966e2f9c140f01d9b1ea68b38400fcfc3483e717bb42e0abe395",
  offerCancelled: "0x4a40cd32d651f926022d1becb42d5a36b402ed80cc06f3c66223b78a771182f6",
  offerAccepted: "0x2a4e3a4628cd76fb0da098326bcf07f4322d6476049d1a5467fa0695738c5bec",
};

type Provider = { request(args: { method: string; params?: unknown[] }): Promise<unknown>; on?: (event: string, handler: (...args: unknown[]) => void) => void; removeListener?: (event: string, handler: (...args: unknown[]) => void) => void };
type Log = { topics: string[]; data: string; blockNumber: string; logIndex: string; transactionHash: string };
type Listing = { seller: string; price: bigint; nonce: bigint };
type Item = { id: number; owner: string; image: string; name: string; status: string; listing?: Listing; listedAt: number };
type Offer = { offerer: string; amount: bigint; expiresAt: number; nonce: bigint };
type Activity = { type: "LIST" | "CANCEL" | "SALE" | "OFFER" | "OFFER CANCEL" | "OFFER ACCEPT"; tokenId: number; actor: string; price?: bigint; timestamp: number; block: number; tx: string };
type View = "home" | "collection" | "activity" | "portfolio";
type Theme = "system" | "dark" | "light";

declare global { interface Window { ethereum?: Provider } }

async function rpc(method: string, params: unknown[] = []) {
  const response = await fetch(CHAIN.rpc, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: Date.now(), method, params }) });
  const body = await response.json();
  if (body.error) throw new Error(body.error.message);
  return body.result;
}
const word = (value: number | bigint) => BigInt(value).toString(16).padStart(64, "0");
const addressWord = (value: string) => value.slice(2).toLowerCase().padStart(64, "0");
const fromWord = (value: string) => `0x${value.slice(-40)}`;
const words = (value: string) => value.slice(2).match(/.{64}/g) ?? [];
const topicAddress = (value: string) => `0x${addressWord(value)}`;
const short = (value: string) => value ? `${value.slice(0, 6)}…${value.slice(-4)}` : "";
const now = () => Math.floor(Date.now() / 1000);

function parseBot(value: string) {
  if (!/^\d+(\.\d{0,18})?$/.test(value.trim())) throw new Error("Enter a valid BOT amount");
  const [whole, fraction = ""] = value.trim().split(".");
  return BigInt(whole) * 10n ** 18n + BigInt(fraction.padEnd(18, "0") || "0");
}
function formatBot(value: bigint) {
  const whole = value / 10n ** 18n;
  const fraction = (value % 10n ** 18n).toString().padStart(18, "0").replace(/0+$/, "").slice(0, 4);
  return fraction ? `${whole}.${fraction}` : whole.toString();
}
function decodeString(hex: string) {
  if (!hex || hex === "0x") return "";
  const data = hex.slice(2); const offset = Number.parseInt(data.slice(0, 64), 16) * 2; const length = Number.parseInt(data.slice(offset, offset + 64), 16) * 2;
  return new TextDecoder().decode(Uint8Array.from((data.slice(offset + 64, offset + 64 + length).match(/.{2}/g) ?? []), part => Number.parseInt(part, 16)));
}
const gateway = (uri: string) => uri.startsWith("ipfs://") ? `https://gateway.pinata.cloud/ipfs/${uri.slice(7)}` : uri;

async function tokenPreview(id: number) {
  const fallback = `/collections/pixel-optimus/${((id - 1) % 12) + 1}.png`;
  try {
    const encoded = await rpc("eth_call", [{ to: COLLECTION.address, data: `${SELECTORS.tokenUri}${word(id)}` }, "latest"]) as string;
    const uri = decodeString(encoded);
    const metadata = await fetch(gateway(uri)).then(result => result.json());
    return { image: gateway(metadata.image || fallback), name: metadata.name || `${COLLECTION.name} #${id}`, status: uri.includes("unrevealed") ? "UNREVEALED" : "LIVE" };
  } catch { return { image: fallback, name: `${COLLECTION.name} #${id}`, status: "INDEXING" }; }
}

async function waitForReceipt(hash: string) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const receipt = await rpc("eth_getTransactionReceipt", [hash]) as { status: string } | null;
    if (receipt) { if (receipt.status !== "0x1") throw new Error("Transaction reverted"); return; }
    await new Promise(resolve => setTimeout(resolve, 1500));
  }
  throw new Error("Transaction is still confirming");
}

function encodeSweep(listings: Item[]) {
  const firstOffset = 128;
  const secondOffset = firstOffset + 32 * (listings.length + 1);
  const total = listings.reduce((sum, item) => sum + item.listing!.price, 0n);
  const ids = `${word(listings.length)}${listings.map(item => word(item.id)).join("")}`;
  const nonces = `${word(listings.length)}${listings.map(item => word(item.listing!.nonce)).join("")}`;
  return { total, data: `${SELECTORS.sweepNative}${addressWord(COLLECTION.address)}${word(firstOffset)}${word(secondOffset)}${word(total)}${ids}${nonces}` };
}

export function Botsea() {
  const [view, setView] = useState<View>("home");
  const [collectionTab, setCollectionTab] = useState<"items" | "activity">("items");
  const [search, setSearch] = useState("");
  const [account, setAccount] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("Reading BOT Chain…");
  const [tx, setTx] = useState("");
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [sweepIds, setSweepIds] = useState<number[]>([]);
  const [sort, setSort] = useState("recent");
  const [listedOnly, setListedOnly] = useState(false);
  const [ownedOnly, setOwnedOnly] = useState(false);
  const [priceInput, setPriceInput] = useState("0.01");
  const [offerInput, setOfferInput] = useState("0.01");
  const [offerDays, setOfferDays] = useState("7");
  const [approved, setApproved] = useState(false);
  const [theme, setTheme] = useState<Theme>("system");
  const [batchMode, setBatchMode] = useState(false);
  const [batchIds, setBatchIds] = useState<number[]>([]);
  const [batchPrice, setBatchPrice] = useState("0.02");
  const [batchRunning, setBatchRunning] = useState(false);

  const applyTheme = (next: Theme) => {
    setTheme(next);
    if (next === "system") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.dataset.theme = next;
    window.localStorage.setItem("botsea-theme", next);
  };
  const cycleTheme = () => applyTheme(theme === "system" ? "dark" : theme === "dark" ? "light" : "system");

  const navigate = (next: View) => { setView(next); window.history.pushState(null, "", `#${next}`); window.scrollTo({ top: 0, behavior: "smooth" }); };

  const readApproval = async (owner: string) => {
    try {
      const encoded = await rpc("eth_call", [{ to: COLLECTION.address, data: `${SELECTORS.isApprovedForAll}${addressWord(owner)}${addressWord(MARKETPLACE)}` }, "latest"]) as string;
      const result = BigInt(encoded) === 1n; setApproved(result); return result;
    } catch { setApproved(false); return false; }
  };

  const loadMarket = async () => {
    setLoading(true); setStatus("Indexing collection, orders and activity…");
    try {
      const [supplyHex, logs] = await Promise.all([
        rpc("eth_call", [{ to: COLLECTION.address, data: SELECTORS.totalSupply }, "latest"]) as Promise<string>,
        rpc("eth_getLogs", [{ address: MARKETPLACE, fromBlock: MARKET_DEPLOYMENT_BLOCK, toBlock: "latest" }]) as Promise<Log[]>,
      ]);
      const supply = Math.min(Number(BigInt(supplyHex)), 500);
      const collectionTopic = topicAddress(COLLECTION.address).toLowerCase();
      const relevant = logs.filter(log => log.topics[1]?.toLowerCase() === collectionTopic);
      const blocks = [...new Set(relevant.map(log => log.blockNumber))];
      const blockTimes = new Map(await Promise.all(blocks.map(async block => {
        const result = await rpc("eth_getBlockByNumber", [block, false]) as { timestamp: string };
        return [block, Number(BigInt(result.timestamp))] as const;
      })));
      const parsedActivity = relevant.flatMap(log => {
        const topic = log.topics[0]?.toLowerCase(); const data = words(log.data); const block = Number(BigInt(log.blockNumber)); const timestamp = blockTimes.get(log.blockNumber) ?? 0;
        if (topic === TOPICS.offerCreated && log.topics[2] && data[0]) return [{ type: "OFFER" as const, tokenId: 0, actor: fromWord(log.topics[2]), price: BigInt(`0x${data[0]}`), timestamp, block, tx: log.transactionHash }];
        if (topic === TOPICS.offerCancelled && log.topics[2] && data[0]) return [{ type: "OFFER CANCEL" as const, tokenId: 0, actor: fromWord(log.topics[2]), price: BigInt(`0x${data[0]}`), timestamp, block, tx: log.transactionHash }];
        if (!log.topics[2] || !log.topics[3]) return [];
        const tokenId = Number(BigInt(log.topics[2])); const actor = fromWord(log.topics[3]); const base = { tokenId, actor, timestamp, block, tx: log.transactionHash };
        if ((topic === TOPICS.listingCreated || topic === TOPICS.listingUpdated) && data[1]) return [{ ...base, type: "LIST" as const, price: BigInt(`0x${data[1]}`) }];
        if (topic === TOPICS.listingCancelled) return [{ ...base, type: "CANCEL" as const }];
        if (topic === TOPICS.sale && data[2]) return [{ ...base, type: "SALE" as const, price: BigInt(`0x${data[2]}`) }];
        if (topic === TOPICS.offerAccepted && data[2]) return [{ ...base, type: "OFFER ACCEPT" as const, price: BigInt(`0x${data[2]}`) }];
        return [];
      }).sort((a, b) => b.block - a.block);

      const nextItems: Item[] = [];
      for (let start = 1; start <= supply; start += 10) {
        const ids = Array.from({ length: Math.min(10, supply - start + 1) }, (_, index) => start + index);
        const batch = await Promise.all(ids.map(async id => {
          const [ownerData, listingData] = await Promise.all([
            rpc("eth_call", [{ to: COLLECTION.address, data: `${SELECTORS.ownerOf}${word(id)}` }, "latest"]) as Promise<string>,
            rpc("eth_call", [{ to: MARKETPLACE, data: `${SELECTORS.getListing}${addressWord(COLLECTION.address)}${word(id)}` }, "latest"]) as Promise<string>,
          ]);
          const listingWords = words(listingData); const executable = listingWords.length >= 6 && BigInt(`0x${listingWords[5]}`) === 1n;
          const listing = executable ? { seller: fromWord(listingWords[0]), price: BigInt(`0x${listingWords[2]}`), nonce: BigInt(`0x${listingWords[4]}`) } : undefined;
          const listedAt = listing ? parsedActivity.find(event => event.type === "LIST" && event.tokenId === id)?.timestamp ?? 0 : 0;
          return { id, owner: fromWord(ownerData), image: `/collections/pixel-optimus/${((id - 1) % 12) + 1}.png`, name: `${COLLECTION.name} #${id}`, status: "LOADING", listing, listedAt } satisfies Item;
        }));
        nextItems.push(...batch);
      }

      const liveOffers = new Map<string, Offer>();
      relevant.slice().sort((a, b) => Number(BigInt(a.blockNumber) - BigInt(b.blockNumber)) || Number(BigInt(a.logIndex) - BigInt(b.logIndex))).forEach(log => {
        const topic = log.topics[0]?.toLowerCase(); const data = words(log.data);
        if (topic === TOPICS.offerCreated) { const offerer = fromWord(log.topics[2]); liveOffers.set(offerer.toLowerCase(), { offerer, amount: BigInt(`0x${data[0]}`), expiresAt: Number(BigInt(`0x${data[1]}`)), nonce: BigInt(`0x${data[2]}`) }); }
        if (topic === TOPICS.offerCancelled) liveOffers.delete(fromWord(log.topics[2]).toLowerCase());
        if (topic === TOPICS.offerAccepted && data[0]) liveOffers.delete(fromWord(data[0]).toLowerCase());
      });
      const activeOffers = [...liveOffers.values()].filter(offer => offer.expiresAt === 0 || offer.expiresAt > now());
      setItems(nextItems); setActivities(parsedActivity); setOffers(activeOffers); setSweepIds(current => current.filter(id => nextItems.some(item => item.id === id && item.listing)));
      setStatus(`${supply} items indexed · ${nextItems.filter(item => item.listing).length} listed · ${activeOffers.length} collection offers`);
      void (async () => {
        for (let start = 0; start < nextItems.length; start += 8) {
          const hydrated = await Promise.all(nextItems.slice(start, start + 8).map(async item => ({ id: item.id, ...(await tokenPreview(item.id)) })));
          const map = new Map(hydrated.map(item => [item.id, item]));
          setItems(current => current.map(item => map.has(item.id) ? { ...item, ...map.get(item.id)! } : item));
        }
      })();
    } catch (error) { setStatus(`Index unavailable · ${error instanceof Error ? error.message : "Retry shortly"}`); }
    finally { setLoading(false); }
  };

  useEffect(() => { const frame = window.requestAnimationFrame(() => void loadMarket()); return () => window.cancelAnimationFrame(frame); }, []);
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const saved = window.localStorage.getItem("botsea-theme");
      setTheme(saved === "dark" || saved === "light" ? saved : "system");
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);
  useEffect(() => {
    const provider = window.ethereum; if (!provider?.on) return;
    const accounts = (...args: unknown[]) => { const next = (args[0] as string[])?.[0] ?? ""; setAccount(next); if (next) void readApproval(next); else setApproved(false); };
    provider.on("accountsChanged", accounts); return () => provider.removeListener?.("accountsChanged", accounts);
  }, []);

  const switchChain = async () => {
    if (!window.ethereum) throw new Error("Install MetaMask or Rabby");
    try { await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: CHAIN.id }] }); }
    catch (error) {
      const detail = error as { code?: number }; if (detail.code === 4001) throw error;
      await window.ethereum.request({ method: "wallet_addEthereumChain", params: [{ chainId: CHAIN.id, chainName: CHAIN.name, nativeCurrency: { name: "BOT", symbol: "BOT", decimals: 18 }, rpcUrls: [CHAIN.rpc], blockExplorerUrls: [CHAIN.explorer] }] });
    }
  };
  const connect = async () => {
    try { await switchChain(); const accounts = await window.ethereum!.request({ method: "eth_requestAccounts" }) as string[]; setAccount(accounts[0]); await readApproval(accounts[0]); setStatus("Wallet connected to BOT Chain mainnet"); }
    catch (error) { setStatus(error instanceof Error ? error.message : "Wallet connection cancelled"); }
  };
  const send = async (data: string, value = 0n, message = "Confirm transaction") => {
    await switchChain(); const accounts = await window.ethereum!.request({ method: "eth_requestAccounts" }) as string[]; const sender = accounts[0]; if (!sender) throw new Error("Connect wallet first");
    setAccount(sender); setStatus(message); setTx("");
    const hash = await window.ethereum!.request({ method: "eth_sendTransaction", params: [{ from: sender, to: MARKETPLACE, data, value: `0x${value.toString(16)}` }] }) as string;
    setTx(hash); setStatus("Transaction submitted · waiting for confirmation"); await waitForReceipt(hash); await loadMarket(); return sender;
  };
  const setApproval = async () => {
    await switchChain(); const accounts = await window.ethereum!.request({ method: "eth_requestAccounts" }) as string[]; const sender = accounts[0];
    setStatus("Enable Botsea trading for this collection");
    const data = `${SELECTORS.setApprovalForAll}${addressWord(MARKETPLACE)}${word(1)}`;
    const hash = await window.ethereum!.request({ method: "eth_sendTransaction", params: [{ from: sender, to: COLLECTION.address, data, value: "0x0" }] }) as string;
    setTx(hash); await waitForReceipt(hash); setApproved(true); setStatus("Collection trading enabled");
  };
  const batchList = async () => {
    if (batchRunning) return;
    const selected = items.filter(item => batchIds.includes(item.id) && account && item.owner.toLowerCase() === account.toLowerCase() && !item.listing);
    try {
      const price = parseBot(batchPrice);
      if (price < 10n ** 16n) throw new Error("Minimum listing is 0.01 BOT");
      if (!selected.length) throw new Error("Select at least one unlisted NFT");
      setBatchRunning(true); setTx("");
      await switchChain();
      const accounts = await window.ethereum!.request({ method: "eth_requestAccounts" }) as string[];
      const sender = accounts[0];
      if (!sender) throw new Error("Connect wallet first");
      setAccount(sender);
      if (!(await readApproval(sender))) {
        setStatus("Batch listing · approve this collection once");
        const approvalHash = await window.ethereum!.request({ method: "eth_sendTransaction", params: [{ from: sender, to: COLLECTION.address, data: `${SELECTORS.setApprovalForAll}${addressWord(MARKETPLACE)}${word(1)}`, value: "0x0" }] }) as string;
        setTx(approvalHash); await waitForReceipt(approvalHash); setApproved(true);
      }
      let completed = 0;
      for (const item of selected) {
        setStatus(`Batch listing · confirm ${completed + 1}/${selected.length} · ${item.name}`);
        const data = `${SELECTORS.createListing}${addressWord(COLLECTION.address)}${word(item.id)}${addressWord(ZERO)}${word(price)}${word(0)}`;
        const hash = await window.ethereum!.request({ method: "eth_sendTransaction", params: [{ from: sender, to: MARKETPLACE, data, value: "0x0" }] }) as string;
        setTx(hash); await waitForReceipt(hash); completed += 1;
        setBatchIds(current => current.filter(id => id !== item.id));
      }
      setStatus(`${completed} NFTs listed successfully at ${formatBot(price)} BOT each`);
      setBatchMode(false); await loadMarket();
    } catch (error) {
      setStatus(`Batch listing paused · ${error instanceof Error ? error.message : "Transaction cancelled"}`);
      await loadMarket();
    } finally { setBatchRunning(false); }
  };
  const listItem = async (item: Item) => {
    try {
      const price = parseBot(priceInput); if (price < 10n ** 16n) throw new Error("Minimum listing is 0.01 BOT"); if (!approved && !(await readApproval(account))) throw new Error("Enable collection trading first");
      const ownListing = item.listing?.seller.toLowerCase() === account.toLowerCase();
      if (ownListing && item.listing && price > item.listing.price) {
        await send(`${SELECTORS.cancelListing}${addressWord(COLLECTION.address)}${word(item.id)}`, 0n, "Step 1/2 · cancel lower listing");
        await send(`${SELECTORS.createListing}${addressWord(COLLECTION.address)}${word(item.id)}${addressWord(ZERO)}${word(price)}${word(0)}`, 0n, "Step 2/2 · confirm higher listing");
      } else {
        const selector = ownListing ? SELECTORS.updateListing : SELECTORS.createListing;
        await send(`${selector}${addressWord(COLLECTION.address)}${word(item.id)}${addressWord(ZERO)}${word(price)}${word(0)}`, 0n, ownListing ? "Confirm new listing price" : "Confirm listing");
      }
      setSelectedItem(null); setStatus(`${COLLECTION.symbol} #${item.id} listed for ${formatBot(price)} BOT`);
    } catch (error) { setStatus(error instanceof Error ? error.message : "Listing failed"); }
  };
  const cancelListing = async (item: Item) => { try { await send(`${SELECTORS.cancelListing}${addressWord(COLLECTION.address)}${word(item.id)}`, 0n, "Confirm listing cancellation"); setSelectedItem(null); setStatus("Listing cancelled"); } catch (error) { setStatus(error instanceof Error ? error.message : "Cancellation failed"); } };
  const buyItem = async (item: Item) => { if (!item.listing) return; try { await send(`${SELECTORS.buyNative}${addressWord(COLLECTION.address)}${word(item.id)}${word(item.listing.nonce)}`, item.listing.price, `Buy ${COLLECTION.symbol} #${item.id} for ${formatBot(item.listing.price)} BOT`); setSelectedItem(null); setStatus("Purchase complete"); } catch (error) { setStatus(error instanceof Error ? error.message : "Purchase failed"); } };
  const sweep = async () => {
    const selected = items.filter(item => sweepIds.includes(item.id) && item.listing); if (selected.length < 2) return;
    try { const encoded = encodeSweep(selected); await send(encoded.data, encoded.total, `Sweep ${selected.length} NFTs for ${formatBot(encoded.total)} BOT`); setSweepIds([]); setStatus(`Sweep complete · ${selected.length} NFTs acquired`); }
    catch (error) { setStatus(error instanceof Error ? error.message : "Sweep failed"); }
  };
  const createOffer = async () => {
    try { const amount = parseBot(offerInput); if (amount < 10n ** 16n) throw new Error("Minimum offer is 0.01 BOT"); const expiry = now() + Number(offerDays) * 86400; await send(`${SELECTORS.createCollectionOffer}${addressWord(COLLECTION.address)}${word(expiry)}`, amount, `Offer ${formatBot(amount)} BOT on any Pixel Optimus`); setStatus("Collection offer is live"); }
    catch (error) { setStatus(error instanceof Error ? error.message : "Offer failed"); }
  };
  const cancelOffer = async () => { try { await send(`${SELECTORS.cancelCollectionOffer}${addressWord(COLLECTION.address)}`, 0n, "Cancel collection offer and refund BOT"); setStatus("Offer cancelled · BOT returned"); } catch (error) { setStatus(error instanceof Error ? error.message : "Offer cancellation failed"); } };
  const acceptOffer = async (offer: Offer, item: Item) => {
    try { if (!approved && !(await readApproval(account))) throw new Error("Enable collection trading first"); await send(`${SELECTORS.acceptCollectionOffer}${addressWord(COLLECTION.address)}${word(item.id)}${addressWord(offer.offerer)}${word(offer.nonce)}`, 0n, `Sell ${COLLECTION.symbol} #${item.id} for ${formatBot(offer.amount)} BOT`); setSelectedItem(null); setStatus("Collection offer accepted"); }
    catch (error) { setStatus(error instanceof Error ? error.message : "Offer acceptance failed"); }
  };

  const listed = items.filter(item => item.listing);
  const floor = listed.length ? listed.reduce((min, item) => item.listing!.price < min ? item.listing!.price : min, listed[0].listing!.price) : 0n;
  const sales = activities.filter(activity => activity.type === "SALE" || activity.type === "OFFER ACCEPT");
  const volume = sales.reduce((sum, activity) => sum + (activity.price ?? 0n), 0n);
  const owners = new Set(items.map(item => item.owner.toLowerCase())).size;
  const ownItems = account ? items.filter(item => item.owner.toLowerCase() === account.toLowerCase()) : [];
  const ownOffer = account ? offers.find(offer => offer.offerer.toLowerCase() === account.toLowerCase()) : undefined;
  const visibleItems = useMemo(() => items.filter(item => {
    if (listedOnly && !item.listing) return false; if (ownedOnly && (!account || item.owner.toLowerCase() !== account.toLowerCase())) return false;
    const query = search.trim().toLowerCase(); return !query || item.name.toLowerCase().includes(query) || String(item.id) === query || COLLECTION.name.toLowerCase().includes(query);
  }).sort((a, b) => {
    if (sort === "price-low") return Number((a.listing?.price ?? 2n ** 255n) - (b.listing?.price ?? 2n ** 255n));
    if (sort === "price-high") return Number((b.listing?.price ?? -1n) - (a.listing?.price ?? -1n));
    return b.listedAt - a.listedAt || a.id - b.id;
  }), [items, listedOnly, ownedOnly, account, search, sort]);
  const sweepItems = items.filter(item => sweepIds.includes(item.id) && item.listing);
  const sweepTotal = sweepItems.reduce((sum, item) => sum + item.listing!.price, 0n);

  const activityTable = <div className="activityTable"><div className="activityRow activityHeader"><span>Event</span><span>Item</span><span>Price</span><span>From</span><span>Time</span></div>{activities.map((event, index) => <a className="activityRow" href={`${CHAIN.explorer}/tx/${event.tx}`} target="_blank" rel="noreferrer" key={`${event.tx}-${index}`}><b className={`event event-${event.type.replace(" ", "-").toLowerCase()}`}>{event.type}</b><span>{event.tokenId ? `${COLLECTION.symbol} #${event.tokenId}` : "COLLECTION"}</span><strong>{event.price !== undefined ? `${formatBot(event.price)} BOT` : "—"}</strong><span>{short(event.actor)}</span><time>{event.timestamp ? new Date(event.timestamp * 1000).toLocaleDateString() : `#${event.block}`}</time></a>)}{!activities.length && <div className="emptyState"><b>No marketplace activity yet</b><span>The first listing will open Botsea&apos;s mainnet history.</span></div>}</div>;

  return <main>
    <header className="topbar">
      <button className="brand" onClick={() => navigate("home")} aria-label="Botsea home"><i>BS</i><b>botsea</b></button>
      <nav><button className={view === "collection" ? "active" : ""} onClick={() => navigate("collection")}>Explore</button><button className={view === "activity" ? "active" : ""} onClick={() => navigate("activity")}>Activity</button><button onClick={() => navigate("home")}>Stats</button></nav>
      <label className="search"><span>⌕</span><input value={search} onChange={event => setSearch(event.target.value)} onFocus={() => view === "home" && navigate("collection")} placeholder="Search collections and items" /></label>
      <button className="themeToggle" onClick={cycleTheme} aria-label={`Theme: ${theme}. Change theme`} title={`Theme: ${theme}`}><span aria-hidden="true">{theme === "dark" ? "☾" : theme === "light" ? "☀" : "◐"}</span><b>{theme}</b></button>
      <a className="chainPill" href={`${CHAIN.explorer}/address/${MARKETPLACE}`} target="_blank" rel="noreferrer"><span />BOT Chain</a>
      {account ? <button className="walletButton connected" onClick={() => navigate("portfolio")}>{short(account)}</button> : <button className="walletButton" onClick={connect}>Connect</button>}
    </header>

    <div className="liveBar"><span className={loading ? "pulse" : ""} />{status}<button onClick={loadMarket} disabled={loading}>{loading ? "SYNCING" : "REFRESH"}</button>{tx && <a href={`${CHAIN.explorer}/tx/${tx}`} target="_blank" rel="noreferrer">VIEW TX ↗</a>}</div>

    {view === "home" && <>
      <section className="hero" id="top">
        <div className="heroCopy"><span className="eyebrow">THE NFT LIQUIDITY LAYER FOR BOT CHAIN</span><h1>Find what<br /><em>moves you.</em></h1><p>Discover, collect and trade the next generation of onchain culture—native to BOT Chain.</p><div className="heroActions"><button className="primary" onClick={() => navigate("collection")}>Explore market</button><button onClick={() => navigate("activity")}>View activity</button></div><div className="protocolTags"><span>NON-CUSTODIAL</span><span>CREATOR ROYALTIES</span><span>ATOMIC SWEEP</span></div></div>
        <button className="featuredCard" onClick={() => navigate("collection")}><img src="/collections/pixel-optimus/1.png" alt="Pixel Optimus featured NFT" /><div><span>FEATURED COLLECTION</span><b>Pixel Optimus <i>✓</i></b><small>BOT Chain · {floor ? `Floor ${formatBot(floor)} BOT` : "Genesis market"}</small></div></button>
      </section>
      <section className="metricStrip"><div><span>Marketplace</span><b>LIVE</b></div><div><span>Collections</span><b>01</b></div><div><span>Items indexed</span><b>{items.length || "—"}</b></div><div><span>Total volume</span><b>{formatBot(volume)} BOT</b></div><div><span>Protocol</span><b>BOT Chain</b></div></section>
      <section className="marketSection">
        <div className="sectionHead"><div><span>LIVE ON BOT CHAIN</span><h2>Trending now</h2></div><div className="range"><button className="active">24H</button><button>7D</button><button>30D</button></div></div>
        <article className="collectionPanel"><div className="collectionTitle"><img src="/collections/pixel-optimus/logo.png" alt="Pixel Optimus" /><div><b>Pixel Optimus <i>✓</i></b><span>{COLLECTION.description}</span></div><button onClick={() => navigate("collection")}>View collection →</button></div><div className="collectionStats"><div><span>Floor</span><b>{floor ? `${formatBot(floor)} BOT` : "—"}</b></div><div><span>Top offer</span><b>{offers.length ? `${formatBot(offers.reduce((top, offer) => offer.amount > top ? offer.amount : top, 0n))} BOT` : "—"}</b></div><div><span>Volume</span><b>{formatBot(volume)} BOT</b></div><div><span>Owners</span><b>{owners || "—"}</b></div></div><div className="nftRail">{items.slice(0, 6).map(item => <button key={item.id} onClick={() => { setSelectedItem(item); navigate("collection"); }}><img src={item.image} alt={item.name} /><span>{item.name}</span><b>{item.listing ? `${formatBot(item.listing.price)} BOT` : "Not listed"}</b></button>)}</div></article>
        <div className="comingCollections"><div><span>ECOSYSTEM EXPANSION</span><h3>More BOT Chain collections are surfacing.</h3></div><button>List a collection <i>COMING SOON</i></button></div>
      </section>
    </>}

    {view === "collection" && <section className="collectionPage">
      <div className="collectionBanner"><div className="orb orb1" /><div className="orb orb2" /><span>BOT CHAIN GENESIS MARKET</span></div>
      <div className="collectionProfile shell"><img src="/collections/pixel-optimus/logo.png" alt="Pixel Optimus" /><div className="profileCopy"><h1>Pixel Optimus <i>✓</i></h1><p>{COLLECTION.description}</p><div><a href={`${CHAIN.explorer}/address/${COLLECTION.address}`} target="_blank" rel="noreferrer">{short(COLLECTION.address)} ↗</a><span>10% creator royalty</span><span>ERC-721</span></div></div><button onClick={createOffer}>Make collection offer</button></div>
      <div className="collectionMetrics shell"><div><span>Floor price</span><b>{floor ? `${formatBot(floor)} BOT` : "—"}</b></div><div><span>Top offer</span><b>{offers.length ? `${formatBot(offers.reduce((top, offer) => offer.amount > top ? offer.amount : top, 0n))} BOT` : "—"}</b></div><div><span>Total volume</span><b>{formatBot(volume)} BOT</b></div><div><span>Owners</span><b>{owners || "—"}</b></div><div><span>Listed</span><b>{listed.length}</b></div><div><span>Supply</span><b>10,000</b></div></div>
      <div className="collectionNav shell"><button className={collectionTab === "items" ? "active" : ""} onClick={() => setCollectionTab("items")}>Items</button><button className={collectionTab === "activity" ? "active" : ""} onClick={() => setCollectionTab("activity")}>Activity</button><div className="offerMaker"><input value={offerInput} onChange={event => setOfferInput(event.target.value)} inputMode="decimal" aria-label="Collection offer in BOT" /><span>BOT</span><select value={offerDays} onChange={event => setOfferDays(event.target.value)}><option value="1">1 day</option><option value="7">7 days</option><option value="30">30 days</option></select>{ownOffer ? <button onClick={cancelOffer}>Cancel my {formatBot(ownOffer.amount)} BOT offer</button> : <button onClick={createOffer}>Place offer</button>}</div></div>
      {collectionTab === "items" ? <div className="marketBrowser shell"><aside><div className="filterTitle"><b>Filters</b><button onClick={() => { setListedOnly(false); setOwnedOnly(false); }}>Clear</button></div><label><input type="checkbox" checked={listedOnly} onChange={event => setListedOnly(event.target.checked)} /><span>Buy now</span><b>{listed.length}</b></label><label><input type="checkbox" checked={ownedOnly} onChange={event => setOwnedOnly(event.target.checked)} /><span>Owned by me</span><b>{ownItems.length}</b></label><details open><summary>Status</summary><button className="filterOption">All items <b>{items.length}</b></button><button className="filterOption">Unrevealed <b>{items.filter(item => item.status === "UNREVEALED").length}</b></button></details><details><summary>Price</summary><div className="priceRange"><input placeholder="Min BOT" /><input placeholder="Max BOT" /></div></details></aside><div className="itemsArea"><div className="itemsToolbar"><span><b>{visibleItems.length}</b> items</span><select value={sort} onChange={event => setSort(event.target.value)}><option value="recent">Recently listed</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></select></div><div className="itemGrid">{visibleItems.map(item => { const isOwn = account && item.owner.toLowerCase() === account.toLowerCase(); const inSweep = sweepIds.includes(item.id); return <article key={item.id} className={inSweep ? "selected" : ""}><button className="itemVisual" onClick={() => { setSelectedItem(item); setPriceInput(item.listing ? formatBot(item.listing.price) : "0.01"); }}><img src={item.image} alt={item.name} /><span>{item.status}</span></button><div className="itemInfo"><small>PIXEL OPTIMUS</small><b>{item.name.replace("Pixel Optimus ", "")}</b><div><strong>{item.listing ? `${formatBot(item.listing.price)} BOT` : "Not listed"}</strong>{item.listing && !isOwn && <button className={inSweep ? "sweepOn" : ""} onClick={() => setSweepIds(current => current.includes(item.id) ? current.filter(id => id !== item.id) : current.length < 20 ? [...current, item.id] : current)}>{inSweep ? "✓" : "+"}</button>}</div></div></article>; })}</div>{!visibleItems.length && <div className="emptyState"><b>No items match</b><span>Clear filters or search a different token ID.</span></div>}</div></div> : <div className="shell collectionActivity">{activityTable}</div>}
    </section>}

    {view === "activity" && <section className="genericPage shell"><div className="pageTitle"><span>BOTSEA SIGNAL FEED</span><h1>Market activity</h1><p>Every listing, sale and collection offer—confirmed on BOT Chain.</p></div><div className="activityStats"><div><span>Volume</span><b>{formatBot(volume)} BOT</b></div><div><span>Sales</span><b>{sales.length}</b></div><div><span>Listings</span><b>{listed.length}</b></div><div><span>Offers</span><b>{offers.length}</b></div></div>{activityTable}</section>}

    {view === "portfolio" && <section className="genericPage shell"><div className="portfolioHead"><div className="avatar">{account ? account.slice(2, 4).toUpperCase() : "BS"}</div><div><span>BOT CHAIN WALLET</span><h1>{account ? short(account) : "Wallet offline"}</h1><a href={account ? `${CHAIN.explorer}/address/${account}` : "#"} target="_blank" rel="noreferrer">View on explorer ↗</a></div>{account ? <button className={batchMode ? "batchActive" : ""} onClick={() => { setBatchMode(current => !current); setBatchIds([]); }}>{batchMode ? "Exit batch mode" : "Batch list"}</button> : <button onClick={connect}>Connect wallet</button>}</div><div className="portfolioTabs"><button className="active">Collected <b>{ownItems.length}</b></button><button>Listings <b>{ownItems.filter(item => item.listing).length}</b></button><button>Offers <b>{ownOffer ? 1 : 0}</b></button></div>{batchMode && <div className="batchListingBar"><div><span>BATCH LISTING</span><b>{batchIds.length} selected</b><small>Choose up to 20 unlisted NFTs. One collection approval, then one wallet confirmation per listing.</small></div><button className="batchTextButton" onClick={() => setBatchIds(ownItems.filter(item => !item.listing).slice(0, 20).map(item => item.id))}>Select all</button><button className="batchTextButton" onClick={() => setBatchIds([])}>Clear</button><label><input value={batchPrice} onChange={event => setBatchPrice(event.target.value)} inputMode="decimal" aria-label="Batch listing price in BOT" /><b>BOT each</b></label><button className="primary" disabled={!batchIds.length || batchRunning} onClick={batchList}>{batchRunning ? "Processing…" : `List ${batchIds.length || "selected"}`}</button></div>}<div className="itemGrid portfolioGrid">{ownItems.map(item => { const selectable = batchMode && !item.listing; const selected = batchIds.includes(item.id); return <article key={item.id} className={selected ? "batchSelected" : ""}>{selectable && <button className="batchSelect" aria-label={`${selected ? "Remove" : "Add"} ${item.name} ${selected ? "from" : "to"} batch listing`} aria-pressed={selected} onClick={() => setBatchIds(current => current.includes(item.id) ? current.filter(id => id !== item.id) : current.length < 20 ? [...current, item.id] : current)}>{selected ? "✓" : "+"}</button>}<button className="itemVisual" onClick={() => selectable ? setBatchIds(current => current.includes(item.id) ? current.filter(id => id !== item.id) : current.length < 20 ? [...current, item.id] : current) : (setSelectedItem(item), setPriceInput(item.listing ? formatBot(item.listing.price) : "0.01"))}><img src={item.image} alt={item.name} /><span>{item.status}</span></button><div className="itemInfo"><small>PIXEL OPTIMUS</small><b>#{item.id}</b><strong>{item.listing ? `${formatBot(item.listing.price)} BOT` : "Not listed"}</strong></div></article>; })}</div>{account && !ownItems.length && <div className="emptyState"><b>No Botsea NFTs found</b><span>This wallet does not hold an indexed collection yet.</span></div>}</section>}

    {selectedItem && <div className="modalBackdrop" onMouseDown={event => event.target === event.currentTarget && setSelectedItem(null)}><section className="itemModal"><button className="modalClose" onClick={() => setSelectedItem(null)}>×</button><div className="modalMedia"><img src={selectedItem.image} alt={selectedItem.name} /><span>{selectedItem.status}</span></div><div className="modalBody"><small>PIXEL OPTIMUS · BOT CHAIN</small><h2>{selectedItem.name}</h2><div className="ownership"><span>Owned by</span><a href={`${CHAIN.explorer}/address/${selectedItem.owner}`} target="_blank" rel="noreferrer">{short(selectedItem.owner)} ↗</a></div>{selectedItem.listing && <div className="saleBox"><span>Current price</span><b>{formatBot(selectedItem.listing.price)} BOT</b><small>Creator royalty is settled automatically.</small></div>}{account && selectedItem.owner.toLowerCase() === account.toLowerCase() ? <div className="ownerActions">{!approved && <button className="primary full" onClick={setApproval}>Enable collection trading</button>}<label><span>{selectedItem.listing ? "New price" : "List price"}</span><div><input value={priceInput} onChange={event => setPriceInput(event.target.value)} inputMode="decimal" /><b>BOT</b></div></label><button className="primary full" onClick={() => listItem(selectedItem)}>{selectedItem.listing ? "Update listing" : "List for sale"}</button>{selectedItem.listing && <button className="secondary full" onClick={() => cancelListing(selectedItem)}>Cancel listing</button>}{offers.filter(offer => offer.offerer.toLowerCase() !== account.toLowerCase()).slice(0, 3).map(offer => <button className="offerAccept" key={offer.offerer} onClick={() => acceptOffer(offer, selectedItem)}>Accept {formatBot(offer.amount)} BOT offer <span>{short(offer.offerer)}</span></button>)}</div> : selectedItem.listing ? <button className="primary full buyButton" onClick={() => buyItem(selectedItem)}>Buy now · {formatBot(selectedItem.listing.price)} BOT</button> : <button className="primary full" onClick={createOffer}>Make collection offer</button>}<div className="detailRows"><div><span>Contract</span><a href={`${CHAIN.explorer}/token/${COLLECTION.address}/instance/${selectedItem.id}`} target="_blank" rel="noreferrer">{short(COLLECTION.address)} ↗</a></div><div><span>Token ID</span><b>{selectedItem.id}</b></div><div><span>Standard</span><b>ERC-721</b></div><div><span>Chain</span><b>BOT Chain</b></div></div></div></section></div>}

    {!!sweepItems.length && <div className="sweepDock"><div><span>SWEEP CART</span><b>{sweepItems.length} items · {formatBot(sweepTotal)} BOT</b></div><div className="sweepThumbs">{sweepItems.slice(0, 5).map(item => <img src={item.image} alt="" key={item.id} />)}</div><button className="clear" onClick={() => setSweepIds([])}>Clear</button><button className="primary" disabled={sweepItems.length < 2} onClick={sweep}>{sweepItems.length < 2 ? "Select 2+" : `Buy ${sweepItems.length} items`}</button></div>}

    <footer><div className="brand"><i>BS</i><b>botsea</b></div><p>The native NFT marketplace for BOT Chain.<br />Non-custodial. Creator-first. Built onchain.</p><div><a href="https://www.botchain.ai/" target="_blank" rel="noreferrer">BOT Chain</a><a href={`${CHAIN.explorer}/address/${MARKETPLACE}`} target="_blank" rel="noreferrer">Marketplace contract</a><span>© 2026 Botsea</span></div></footer>
  </main>;
}
