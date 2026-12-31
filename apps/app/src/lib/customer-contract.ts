export type CustomerInput = { name: string; email: string | null; phone: string | null; notes: string | null };
export type CustomerRecord = CustomerInput & { id: string; workspaceId: string; createdAt: string };

export function validateCustomerInput(input: CustomerInput): CustomerInput {
  const name = input.name.trim().replace(/\s+/g, " ");
  const email = input.email?.trim().toLowerCase() || null;
  const phone = input.phone?.trim() || null;
  const notes = input.notes?.trim() || null;
  if (name.length < 2 || name.length > 160) throw new Error("Customer name must be 2–160 characters.");
  if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) throw new Error("Customer email is invalid.");
  if (phone && (phone.length > 40 || !/^\+?[0-9 ()-]{5,40}$/.test(phone))) throw new Error("Customer phone is invalid.");
  if (notes && notes.length > 2000) throw new Error("Customer notes exceed the supported length.");
  if (!email && !phone) throw new Error("Provide an email or phone for follow-up.");
  return { name, email, phone, notes };
}
