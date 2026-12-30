export const METHOD_NAMES = { cash: "Cash", upi: "UPI", bank: "Bank" } as const;
export type Method = keyof typeof METHOD_NAMES;
