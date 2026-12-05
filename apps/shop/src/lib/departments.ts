// Homepage department destinations. These mirror the header navigation in
// ShopLayout; Work has no dedicated collection yet, so it opens all products.
export type Department = { key: "drive" | "home" | "pet" | "travel" | "work"; name: string; to: string; line: string };

export const departments: Department[] = [
  { key: "drive", name: "Drive", to: "/drive", line: "Useful technology and equipment for the road." },
  { key: "home", name: "Home", to: "/home-outdoor", line: "Considered products for everyday living, indoors and out." },
  { key: "pet", name: "Pet", to: "/companion", line: "Thoughtful essentials for the animals you live with." },
  { key: "travel", name: "Travel", to: "/travel", line: "Practical products for journeys and exploration." },
  { key: "work", name: "Work", to: "/products", line: "Tools and essentials for getting work done." },
];
