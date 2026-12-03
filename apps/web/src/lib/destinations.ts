// Cross-product destinations owned by other Quincestone applications.
// Every hostname below was checked against the live deployment before use;
// change a destination here rather than hard-coding it in a page.

export const destinations = {
  shop: "https://shop.quincestone.com",
  shopHowWeChoose: "https://shop.quincestone.com/how-we-choose",
  account: "https://account.quincestone.com",
  accountSignIn: "https://account.quincestone.com/sign-in",
  accountSignUp: "https://account.quincestone.com/sign-up",
  accountOrders: "https://account.quincestone.com/orders",
  accountSaved: "https://account.quincestone.com/saved",
  accountSupport: "https://account.quincestone.com/support",
  business: "https://app.quincestone.com",
  // Live Deals deployment. The canonical spelling (quincestonedeals.app vs
  // quincestonedeal.app) still awaits domain-owner confirmation; only this
  // hostname currently resolves.
  deals: "https://quincestonedeals.app",
  admin: "https://admin.quincestone.com",
} as const;

export const contactEmail = "hello@quincestone.com";

export type ShopDepartment = { name: string; slug: string; description: string };

export const shopDepartments: ShopDepartment[] = [
  { name: "Drive", slug: "drive", description: "Useful technology and equipment for the road." },
  { name: "Home", slug: "home", description: "Considered products for everyday living." },
  { name: "Pet", slug: "pet", description: "Thoughtful essentials for companion animals." },
  { name: "Travel", slug: "travel", description: "Practical products for journeys and exploration." },
  { name: "Work", slug: "work", description: "Tools and essentials for getting work done." },
];

export type EcosystemProduct = {
  key: "shop" | "deals" | "business" | "account" | "edge" | "admin";
  name: string;
  short: string;
  role: string;
  audience: string;
  href: string;
  host: string;
  external: boolean;
  status: string;
  cta: string;
  image?: { src: string; alt: string; width: number; height: number };
};

export const ecosystem: EcosystemProduct[] = [
  {
    key: "shop",
    name: "Quincestone Shop",
    short: "Shop",
    role: "Product discovery and fixed-price commerce across five focused departments.",
    audience: "Customers",
    href: destinations.shop,
    host: "shop.quincestone.com",
    external: true,
    status: "Deployed. Products appear only after they pass the publication standard.",
    cta: "Visit the Shop",
  },
  {
    key: "deals",
    name: "Quincestone Deals",
    short: "Deals",
    role: "Negotiated commerce: offers, terms, counteroffers and agreements kept in one record.",
    audience: "Buyers, sellers and partners",
    href: destinations.deals,
    host: "quincestonedeals.app",
    external: true,
    status: "Deployed. Drafting is available; persistent deal rooms, approvals, signatures and payments are not connected yet.",
    cta: "Open Deals",
    image: { src: "/media/products/deals.webp", alt: "Quincestone Deals home page: Business deals deserve a system of record.", width: 1200, height: 750 },
  },
  {
    key: "business",
    name: "Quincestone Business OS",
    short: "Business OS",
    role: "Authorized business workspaces for projects, requests, operations and delivery.",
    audience: "Businesses and their teams",
    href: destinations.business,
    host: "app.quincestone.com",
    external: true,
    status: "Deployed. Sign-in is available; access requires an authorized workspace membership.",
    cta: "Open Business OS",
    image: { src: "/media/products/business-os.webp", alt: "Quincestone Business OS workspace sign-in screen.", width: 1200, height: 750 },
  },
  {
    key: "account",
    name: "Quincestone Account",
    short: "Account",
    role: "One personal identity for orders, saved items, addresses, security and support.",
    audience: "Everyone who uses Quincestone",
    href: destinations.accountSignIn,
    host: "account.quincestone.com",
    external: true,
    status: "Deployed. Identity only: an account never grants business or operator authority by itself.",
    cta: "Sign in to Account",
    image: { src: "/media/products/account.webp", alt: "Quincestone Account sign-in screen.", width: 580, height: 720 },
  },
  {
    key: "edge",
    name: "Quincestone Edge",
    short: "Edge",
    role: "The governed intelligence layer that understands requests and routes them, with human review where authority is required.",
    audience: "Businesses running customer journeys",
    href: "/edge",
    host: "quincestone.com/edge",
    external: false,
    status: "Public demonstrations are illustrative and use no live customer data.",
    cta: "Explore Edge",
  },
  {
    key: "admin",
    name: "Quincestone Admin",
    short: "Admin",
    role: "The internal control plane Quincestone uses to govern products, publication, orders and access.",
    audience: "Authorized Quincestone operators only",
    href: destinations.admin,
    host: "admin.quincestone.com",
    external: true,
    status: "Internal. Customer or workspace roles never grant operator authority.",
    cta: "Operator access",
  },
];
