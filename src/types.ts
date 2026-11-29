export type Lang = 'en-IN' | 'hi-IN' | 'kn-IN';

export interface Booking {
  id: string;
  customer: string;
  service: string;
  date: string; // YYYY-MM-DD (local)
  time: string; // HH:mm (24h)
  address?: string;
  amount?: number; // rupees owed for the job
  paid: boolean;
  completed: boolean;
  sample?: boolean;
  createdAt: string;
}

export type Draft = Omit<Booking, 'id' | 'paid' | 'completed' | 'createdAt' | 'sample'>;

export interface ParseResult {
  draft: Partial<Draft>;
  missing: ('customer' | 'service' | 'date' | 'time')[];
  assumptions: string[];
}
