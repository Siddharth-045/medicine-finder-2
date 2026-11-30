export type UserRole = 'customer' | 'pharmacy_owner' | 'admin';

export type AvailabilityStatus = 'in_stock' | 'low_stock' | 'out_of_stock' | 'unknown';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface User {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  role: UserRole;
  is_active: number;
  is_demo?: number;
  created_at?: string;
}

export interface Pharmacy {
  id: number;
  name: string;
  license_number: string;
  address: string;
  city: string;
  state: string;
  pin_code: string;
  phone: string;
  email: string;
  latitude: number;
  longitude: number;
  opening_hours: string;
  approval_status: ApprovalStatus;
  is_demo_data: number;
  created_at?: string;
  updated_at?: string;
  stocked_medicines_count?: number;
  distance_km?: number | null;
  owner_name?: string;
  owner_email?: string;
  inventory_count?: number;
}

export interface Medicine {
  id: number;
  name: string;
  brand_name: string;
  generic_name: string;
  salt_composition: string;
  manufacturer: string;
  dosage_form: string;
  strength: string;
  packaging: string;
  category: string;
  prescription_required: number;
  description: string;
  lowest_price?: number | null;
  highest_price?: number | null;
  available_pharmacies?: number;
  favourited_at?: string;
  viewed_at?: string;
}

export interface AvailabilityListing {
  inventory_id: number;
  price: number;
  quantity: number;
  availability_status: AvailabilityStatus;
  is_demo_data: number;
  last_updated_at: string;
  pharmacy_id: number;
  pharmacy_name: string;
  address: string;
  city: string;
  state: string;
  pin_code: string;
  phone: string;
  latitude: number;
  longitude: number;
  opening_hours: string;
  pharmacy_is_demo: number;
  distance_km: number | null;
  is_lowest_price: boolean;
}

export interface OwnerInventoryItem {
  id: number;
  pharmacy_id: number;
  medicine_id: number;
  price: number;
  quantity: number;
  availability_status: AvailabilityStatus;
  is_demo_data: number;
  last_updated_at: string;
  medicine_name: string;
  brand_name: string;
  generic_name: string;
  strength: string;
  dosage_form: string;
  category: string;
  manufacturer: string;
}

export interface InventoryHistoryItem {
  id: number;
  inventory_id: number | null;
  pharmacy_id: number;
  medicine_id: number;
  action_type: 'create' | 'update' | 'delete';
  previous_price: number | null;
  new_price: number | null;
  previous_quantity: number | null;
  new_quantity: number | null;
  previous_status: string | null;
  new_status: string | null;
  note: string | null;
  created_at: string;
  medicine_name: string;
  brand_name: string;
  strength: string;
  updated_by_name: string;
}

export interface SearchHistoryItem {
  id: number;
  query: string;
  results_count: number;
  searched_at: string;
}

export interface DataReport {
  id: number;
  pharmacy_id: number;
  medicine_id: number;
  issue_type: string;
  description: string;
  status: 'open' | 'resolved' | 'dismissed';
  admin_notes: string | null;
  created_at: string;
  resolved_at: string | null;
  pharmacy_name: string;
  medicine_name: string;
  reporter_name: string | null;
}

export interface AuditLogItem {
  id: number;
  actor_user_id: number | null;
  action: string;
  target_type: string;
  target_id: number | null;
  details_json: string | null;
  ip_address: string | null;
  created_at: string;
  actor_name: string | null;
  actor_email: string | null;
}

export interface PublicStats {
  medicines_count: number;
  approved_pharmacies: number;
  inventory_listings: number;
  cities_count: number;
  categories: Array<{ category: string; count: number }>;
}

export interface AdminStats {
  total_users: number;
  total_pharmacies: number;
  approved_pharmacies: number;
  pending_pharmacies: number;
  total_medicines: number;
  total_inventory_listings: number;
  open_reports: number;
}
