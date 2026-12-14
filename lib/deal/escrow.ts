import type { EscrowGateKey, Localized, Order } from "@/lib/types/domain";

export interface EscrowGate {
  key: EscrowGateKey;
  label: Localized;
  unlocked: boolean;
  /** Plain-language condition the escrow partner's webhook checks. */
  condition: Localized;
}

export type EscrowState = "NONE" | "LOCKED" | "PARTIAL" | "RELEASED" | "REFUND_ELIGIBLE";

export interface EscrowStatus {
  state: EscrowState;
  gates: EscrowGate[];
  unlockedCount: number;
  lockedAmount: number;
  tokenAmount: number;
}

/**
 * Milestone escrow. Each gate is a boolean flag derived from verified order state;
 * the escrow partner releases funds only when all three are TRUE (webhook-driven in production).
 */
export function escrowStatus(order: Order): EscrowStatus {
  const gates: EscrowGate[] = [
    {
      key: "TITLE_CLEARED",
      label: { en: "Title cleared", mr: "मालकी स्पष्ट", hi: "स्वामित्व स्पष्ट" },
      unlocked: order.certificate?.verdict === "CLEAR",
      condition: { en: "Advocate's signed certificate says CLEAR", mr: "वकिलांचे स्वाक्षरीत प्रमाणपत्र 'स्पष्ट'", hi: "अधिवक्ता का हस्ताक्षरित प्रमाणपत्र 'स्पष्ट'" },
    },
    {
      key: "DEED_REGISTERED",
      label: { en: "Deed registered", mr: "खत नोंदणी", hi: "विलेख पंजीकृत" },
      unlocked: Boolean(order.registration),
      condition: { en: "Sale deed registered at the Sub-Registrar", mr: "दुय्यम निबंधकाकडे खरेदीखत नोंदणी", hi: "उप-पंजीयक के यहाँ विक्रय विलेख पंजीकृत" },
    },
    {
      key: "MUTATION_CERTIFIED",
      label: { en: "Mutation certified", mr: "फेरफार प्रमाणित", hi: "दाखिल-खारिज प्रमाणित" },
      unlocked: order.mutation?.status === "CERTIFIED",
      condition: { en: "Your name certified on the Record of Rights", mr: "अभिलेखावर तुमचे नाव प्रमाणित", hi: "अभिलेख पर आपका नाम प्रमाणित" },
    },
  ];
  const unlockedCount = gates.filter((g) => g.unlocked).length;
  const tokenAmount = order.escrow?.tokenAmount ?? 0;
  let state: EscrowState = "NONE";
  if (order.escrow && tokenAmount > 0) {
    if (order.certificate?.verdict === "RED_FLAG") state = "REFUND_ELIGIBLE";
    else if (unlockedCount === gates.length) state = "RELEASED";
    else state = unlockedCount > 0 ? "PARTIAL" : "LOCKED";
  }
  return {
    state,
    gates,
    unlockedCount,
    tokenAmount,
    lockedAmount: state === "LOCKED" || state === "PARTIAL" || state === "REFUND_ELIGIBLE" ? tokenAmount : 0,
  };
}
