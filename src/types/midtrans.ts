export interface MidtransNotification {
  order_id: string;
  transaction_id: string;
  transaction_status: string;
  payment_type?: string;
  fraud_status?: string;
  gross_amount: string;
  status_code: string;
  signature_key: string;
  settlement_time?: string;
}

export interface MidtransTransactionItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

export type PlanCode = "PRO_M" | "PRO_Y";
