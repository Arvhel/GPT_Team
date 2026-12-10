export type CustomerStatus = "active" | "archived";
export type EmployeeStatus = "active" | "archived";
export type EmploymentType =
  | "full_time"
  | "part_time"
  | "contractor"
  | "intern";
export type EmploymentStatus =
  | "active"
  | "on_leave"
  | "terminated"
  | "suspended";
export type ProductStatus = "draft" | "active" | "archived" | "out_of_stock";
export type SaleStatus = "pending" | "completed" | "cancelled" | "deleted";
export type SalePaymentMethod =
  | "cash"
  | "bank_transfer"
  | "credit_card"
  | "paypal"
  | "stripe";
export type UserRole =
  | "superadmin"
  | "admin"
  | "hr_manager"
  | "sales_rep"
  | "crm_agent"
  | "product_manager"
  | "employee";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type CustomerRow = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  address: string | null;
  status: CustomerStatus;
  created_at: string;
  updated_at: string;
};

export type ProductRow = {
  id: string;
  category_id: string | null;
  sku: string;
  name: string;
  description: string | null;
  unit_price: number;
  cost_price: number | null;
  status: ProductStatus;
  user_id: string | null;
  created_at: string;
  updated_at: string;
};

export type ProductPriceHistoryRow = {
  id: string;
  product_id: string;
  unit_price: number;
  cost_price: number | null;
  effective_at: string;
  notes: string | null;
  created_by: string | null;
  created_at: string;
};

type ProductCategoryRow = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  parent_id: string | null;
  created_at: string;
  updated_at: string;
};

type ProductInventoryRow = {
  id: string;
  product_id: string;
  stock_quantity: number;
  low_stock_threshold: number;
  warehouse_location: string | null;
  last_restocked_at: string | null;
  created_at: string;
  updated_at: string;
};

type ProductInventoryInsert = {
  id?: string;
  product_id: string;
  stock_quantity?: number;
  low_stock_threshold?: number;
  warehouse_location?: string | null;
  last_restocked_at?: string | null;
  created_at?: string;
  updated_at?: string;
};

type DepartmentRow = {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
};

export type JobRow = {
  id: string;
  title: string;
  description: string | null;
  created_at: string;
  updated_at: string;
};

export type EmployeeJobHistoryRow = {
  id: string;
  employee_id: string;
  department_id: string | null;
  job_title: string;
  employment_type: EmploymentType | null;
  effective_date: string;
  end_date: string | null;
  notes: string | null;
  previous_job_id: string | null;
  new_job_id: string | null;
  previous_department_id: string | null;
  new_department_id: string | null;
  created_at: string;
  updated_at: string;
};

export type EmployeeSalaryRow = {
  employee_id: string;
  salary: number;
  created_at: string;
  updated_at: string;
};

type EmployeeRow = {
  id: string;
  profile_id: string | null;
  department_id: string | null;
  job_id: string | null;
  employee_code: string | null;
  job_title: string;
  employment_type: EmploymentType;
  employment_status: EmploymentStatus;
  hire_date: string;
  separation_date: string | null;
  manager_id: string | null;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  position: string | null;
  status: EmployeeStatus;
  created_at: string;
  updated_at: string;
};

export type SaleRow = {
  id: string;
  transaction_number: string;
  customer_id: string;
  salesperson_employee_id: string | null;
  total_amount: number;
  status: SaleStatus;
  deleted_at: string | null;
  deleted_by: string | null;
  status_before_delete: Exclude<SaleStatus, "deleted"> | null;
  restored_at: string | null;
  restored_by: string | null;
  user_id: string;
  created_at: string;
  updated_at: string;
};

export type SaleLifecycleEvent = {
  action: "deleted" | "restored";
  actor_id: string;
  actor_email: string;
  from_status: SaleStatus;
  to_status: SaleStatus;
  created_at: string;
};

export type SalePaymentRow = {
  id: string;
  sale_id: string;
  amount: number;
  payment_method: SalePaymentMethod;
  payment_date: string;
  recorded_by: string;
  created_at: string;
};

export type SaleItemRow = {
  id: string;
  sale_id: string;
  product_id: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
};

export type AuditLogRow = {
  id: string;
  user_id: string | null;
  action_type: string;
  module: string;
  record_id: string | null;
  details: Json | null;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      audit_logs: {
        Row: AuditLogRow;
        Insert: {
          id?: string;
          user_id?: string | null;
          action_type: string;
          module: string;
          record_id?: string | null;
          details?: Json | null;
          created_at?: string;
        };
        Update: Partial<AuditLogRow>;
        Relationships: [];
      };
      customers: {
        Row: CustomerRow;
        Insert: {
          id?: string;
          name: string;
          email: string;
          phone?: string | null;
          address?: string | null;
          status?: CustomerStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<CustomerRow>;
        Relationships: [];
      };
      departments: {
        Row: DepartmentRow;
        Insert: {
          id?: string;
          name: string;
          code?: string | null;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<DepartmentRow>;
        Relationships: [];
      };
      jobs: {
        Row: JobRow;
        Insert: {
          id?: string;
          title: string;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<JobRow>;
        Relationships: [];
      };
      employees: {
        Row: EmployeeRow;
        Insert: {
          id?: string;
          profile_id?: string | null;
          department_id: string;
          job_id?: string | null;
          employee_code?: string | null;
          job_title: string;
          employment_type?: EmployeeRow["employment_type"];
          employment_status?: EmployeeRow["employment_status"];
          hire_date: string;
          separation_date?: string | null;
          manager_id?: string | null;
          first_name: string;
          last_name: string;
          email: string;
          phone?: string | null;
          position: string;
          status?: EmployeeStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<EmployeeRow>;
        Relationships: [
          {
            foreignKeyName: "employees_department_id_fkey";
            columns: ["department_id"];
            isOneToOne: false;
            referencedRelation: "departments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "employees_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
        ];
      };
      employee_salaries: {
        Row: EmployeeSalaryRow;
        Insert: {
          employee_id: string;
          salary: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<EmployeeSalaryRow>;
        Relationships: [
          {
            foreignKeyName: "employee_salaries_employee_id_fkey";
            columns: ["employee_id"];
            isOneToOne: true;
            referencedRelation: "employees";
            referencedColumns: ["id"];
          },
        ];
      };
      employee_job_history: {
        Row: EmployeeJobHistoryRow;
        Insert: {
          id?: string;
          employee_id: string;
          department_id?: string | null;
          job_title: string;
          employment_type?: EmploymentType | null;
          effective_date: string;
          end_date?: string | null;
          notes?: string | null;
          previous_job_id?: string | null;
          new_job_id?: string | null;
          previous_department_id?: string | null;
          new_department_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<EmployeeJobHistoryRow>;
        Relationships: [
          {
            foreignKeyName: "employee_job_history_employee_id_fkey";
            columns: ["employee_id"];
            isOneToOne: false;
            referencedRelation: "employees";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "employee_job_history_department_id_fkey";
            columns: ["department_id"];
            isOneToOne: false;
            referencedRelation: "departments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "employee_job_history_previous_job_id_fkey";
            columns: ["previous_job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "employee_job_history_new_job_id_fkey";
            columns: ["new_job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "employee_job_history_previous_department_id_fkey";
            columns: ["previous_department_id"];
            isOneToOne: false;
            referencedRelation: "departments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "employee_job_history_new_department_id_fkey";
            columns: ["new_department_id"];
            isOneToOne: false;
            referencedRelation: "departments";
            referencedColumns: ["id"];
          },
        ];
      };
      products: {
        Row: ProductRow;
        Insert: Omit<ProductRow, "id" | "created_at" | "updated_at"> &
          Partial<Pick<ProductRow, "id" | "created_at" | "updated_at">>;
        Update: Partial<ProductRow>;
        Relationships: [];
      };
      product_price_history: {
        Row: ProductPriceHistoryRow;
        Insert: Omit<
          ProductPriceHistoryRow,
          "id" | "created_at" | "created_by"
        > &
          Partial<
            Pick<ProductPriceHistoryRow, "id" | "created_at" | "created_by">
          >;
        Update: Partial<
          Omit<ProductPriceHistoryRow, "id" | "product_id" | "created_at">
        >;
        Relationships: [
          {
            foreignKeyName: "product_price_history_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "product_price_history_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      product_categories: {
        Row: ProductCategoryRow;
        Insert: {
          id?: string;
          name: string;
          slug: string;
          description?: string | null;
          parent_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<ProductCategoryRow>;
        Relationships: [];
      };
      product_inventory: {
        Row: ProductInventoryRow;
        Insert: ProductInventoryInsert;
        Update: Partial<ProductInventoryRow>;
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string | null;
          role: UserRole;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name?: string | null;
          role?: UserRole;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          full_name?: string | null;
          role?: UserRole;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      sales: {
        Row: SaleRow;
        Insert: {
          id?: string;
          salesperson_employee_id?: string | null;
          customer_id: string;
          total_amount?: number;
          status?: SaleStatus;
          deleted_at?: string | null;
          deleted_by?: string | null;
          status_before_delete?: Exclude<SaleStatus, "deleted"> | null;
          restored_at?: string | null;
          restored_by?: string | null;
          user_id: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<SaleRow>;
        Relationships: [
          {
            foreignKeyName: "sales_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sales_salesperson_employee_id_fkey";
            columns: ["salesperson_employee_id"];
            isOneToOne: false;
            referencedRelation: "employees";
            referencedColumns: ["id"];
          },
        ];
      };
      sale_payments: {
        Row: SalePaymentRow;
        Insert: {
          id?: string;
          sale_id: string;
          amount: number;
          payment_method: SalePaymentMethod;
          payment_date?: string;
          recorded_by: string;
          created_at?: string;
        };
        Update: Partial<SalePaymentRow>;
        Relationships: [
          {
            foreignKeyName: "sale_payments_sale_id_fkey";
            columns: ["sale_id"];
            isOneToOne: false;
            referencedRelation: "sales";
            referencedColumns: ["id"];
          },
        ];
      };
      sale_items: {
        Row: SaleItemRow;
        Insert: {
          id?: string;
          sale_id: string;
          product_id: string;
          quantity: number;
          unit_price: number;
          subtotal: number;
        };
        Update: Partial<SaleItemRow>;
        Relationships: [
          {
            foreignKeyName: "sale_items_sale_id_fkey";
            columns: ["sale_id"];
            isOneToOne: false;
            referencedRelation: "sales";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sale_items_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      can_create_employee_account: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      is_current_user_superadmin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      get_audit_log_users: {
        Args: Record<PropertyKey, never>;
        Returns: {
          id: string;
          email: string;
          full_name: string | null;
        }[];
      };
      is_hr_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      is_customer_manager: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      is_sales_manager: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      is_product_manager: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      create_sale_transaction: {
        Args: {
          p_customer_id: string;
          p_salesperson_employee_id: string;
          p_items: Json;
        };
        Returns: string;
      };
      get_salespeople: {
        Args: {
          p_search?: string | null;
          p_employee_ids?: string[] | null;
        };
        Returns: {
          id: string;
          full_name: string;
          email: string | null;
        }[];
      };
      save_product: {
        Args: {
          p_product_id: string | null;
          p_category_id: string | null;
          p_sku: string;
          p_name: string;
          p_description: string | null;
          p_unit_price: number;
          p_cost_price: number | null;
          p_stock_quantity: number;
          p_status: string;
        };
        Returns: string | null;
      };
      archive_product: {
        Args: { p_product_id: string };
        Returns: string | null;
      };
      restore_product: {
        Args: { p_product_id: string };
        Returns: string | null;
      };
      get_product_prices_as_of: {
        Args: { p_product_ids: string[]; p_as_of_date?: string };
        Returns: {
          product_id: string;
          unit_price: number;
          cost_price: number | null;
          effective_at: string;
          price_source: string;
        }[];
      };
      add_product_price_history: {
        Args: {
          p_product_id: string;
          p_unit_price: number;
          p_cost_price: number | null;
          p_effective_at: string;
          p_notes: string | null;
        };
        Returns: string | null;
      };
      update_product_price_history: {
        Args: {
          p_product_id: string;
          p_price_history_id: string;
          p_unit_price: number;
          p_cost_price: number | null;
          p_effective_at: string;
          p_notes: string | null;
        };
        Returns: string | null;
      };
      delete_product_price_history: {
        Args: { p_product_id: string; p_price_history_id: string };
        Returns: string | null;
      };
      update_sale_status_transaction: {
        Args: {
          p_sale_id: string;
          p_status: string;
        };
        Returns: string | null;
      };
      soft_delete_sale: {
        Args: { p_sale_id: string };
        Returns: string | null;
      };
      restore_sale: {
        Args: { p_sale_id: string };
        Returns: string | null;
      };
      get_sale_lifecycle_events: {
        Args: { p_sale_id: string };
        Returns: SaleLifecycleEvent[];
      };
      record_sale_payment: {
        Args: {
          p_sale_id: string;
          p_amount: number;
          p_payment_method: SalePaymentMethod;
          p_payment_date: string;
        };
        Returns: string;
      };
      save_sale_line_item: {
        Args: {
          p_sale_id: string;
          p_sale_item_id: string | null;
          p_product_id: string;
          p_quantity: number;
        };
        Returns: string | null;
      };
      delete_sale_line_item: {
        Args: {
          p_sale_id: string;
          p_sale_item_id: string;
        };
        Returns: string | null;
      };
    };
    Enums: {
      product_status: ProductStatus;
      user_role: UserRole;
      employment_type: EmployeeRow["employment_type"];
      employment_status: EmployeeRow["employment_status"];
      attendance_status: "present" | "absent" | "late" | "half_day" | "excused";
      leave_type:
        | "annual"
        | "sick"
        | "maternity"
        | "paternity"
        | "unpaid"
        | "bereavement";
      leave_status: "pending" | "approved" | "rejected" | "cancelled";
    };
    CompositeTypes: Record<string, never>;
  };
};
