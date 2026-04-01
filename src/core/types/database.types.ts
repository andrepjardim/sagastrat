export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      properties: {
        Row: {
          id: string;
          ref: string | null;
          title: string;
          description: string | null;
          type: string;
          status: string;
          pipeline: string;
          price: number | null;
          area: number | null;
          bedrooms: number | null;
          bathrooms: number | null;
          energy_class: string | null;
          address: string | null;
          locality: string | null;
          parish_id: string | null;
          lat: number | null;
          lng: number | null;
          photos: Json | null;
          agent_id: string | null;
          owner_name: string | null;
          owner_contact: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["properties"]["Row"],
          "id" | "created_at" | "updated_at"
        > & { id?: string; created_at?: string; updated_at?: string };
        Update: Partial<
          Database["public"]["Tables"]["properties"]["Insert"]
        >;
        Relationships: [
          {
            foreignKeyName: "properties_parish_id_fkey";
            columns: ["parish_id"];
            referencedRelation: "parishes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "properties_agent_id_fkey";
            columns: ["agent_id"];
            referencedRelation: "agents";
            referencedColumns: ["id"];
          },
        ];
      };
      parishes: {
        Row: {
          id: string;
          name: string;
          municipality: string;
          region: string;
          polygon: Json | null;
        };
        Insert: Omit<Database["public"]["Tables"]["parishes"]["Row"], "id"> & {
          id?: string;
        };
        Update: Partial<Database["public"]["Tables"]["parishes"]["Insert"]>;
        Relationships: [];
      };
      agents: {
        Row: {
          id: string;
          user_id: string | null;
          name: string;
          phone: string | null;
          photo_url: string | null;
          created_at: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["agents"]["Row"],
          "id" | "created_at"
        > & { id?: string; created_at?: string };
        Update: Partial<Database["public"]["Tables"]["agents"]["Insert"]>;
        Relationships: [];
      };
      sessions: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          state: Json;
          created_at: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["sessions"]["Row"],
          "id" | "created_at"
        > & { id?: string; created_at?: string };
        Update: Partial<Database["public"]["Tables"]["sessions"]["Insert"]>;
        Relationships: [];
      };
      consultants: {
        Row: {
          id: string;
          nome: string;
          email: string | null;
          telefone: string | null;
          foto_url: string | null;
          ativo: boolean;
          created_at: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["consultants"]["Row"],
          "id" | "created_at" | "ativo"
        > & { id?: string; created_at?: string; ativo?: boolean };
        Update: Partial<Database["public"]["Tables"]["consultants"]["Insert"]>;
        Relationships: [];
      };
      zones: {
        Row: {
          id: string;
          name: string;
          geojson: Json;
          color: string;
          status: string;
          consultant_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["zones"]["Row"],
          "id" | "created_at" | "updated_at"
        > & { id?: string; created_at?: string; updated_at?: string };
        Update: Partial<Database["public"]["Tables"]["zones"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "zones_consultant_id_fkey";
            columns: ["consultant_id"];
            referencedRelation: "consultants";
            referencedColumns: ["id"];
          },
        ];
      };
      routes: {
        Row: {
          id: string;
          zone_id: string;
          name: string;
          waypoints: Json;
          consultant_id: string | null;
          scheduled_date: string | null;
          created_at: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["routes"]["Row"],
          "id" | "created_at" | "waypoints"
        > & { id?: string; created_at?: string; waypoints?: Json };
        Update: Partial<Database["public"]["Tables"]["routes"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "routes_zone_id_fkey";
            columns: ["zone_id"];
            referencedRelation: "zones";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "routes_consultant_id_fkey";
            columns: ["consultant_id"];
            referencedRelation: "consultants";
            referencedColumns: ["id"];
          },
        ];
      };
      sce_certificates: {
        Row: {
          id: string;
          certificate_number: string;
          energy_class: string | null;
          document_type: string | null;
          address: string | null;
          locality: string | null;
          parish_name: string | null;
          municipality: string | null;
          issue_date: string | null;
          validity_date: string | null;
          expert_number: string | null;
          conservatory: string | null;
          property_number: string | null;
          matricial_article: string | null;
          fraction: string | null;
          cert_status: string | null;
          lat: number | null;
          lng: number | null;
          geocoded_at: string | null;
          geocode_failed: boolean;
          property_id: string | null;
          imported_at: string | null;
          scraped_by: string | null;
          scraped_at: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["sce_certificates"]["Row"],
          "id" | "scraped_at" | "geocode_failed"
        > & { id?: string; scraped_at?: string; geocode_failed?: boolean };
        Update: Partial<
          Database["public"]["Tables"]["sce_certificates"]["Insert"]
        >;
        Relationships: [
          {
            foreignKeyName: "sce_certificates_property_id_fkey";
            columns: ["property_id"];
            referencedRelation: "properties";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      property_type: "apartamento" | "moradia" | "terreno" | "comercial" | "garagem" | "outro";
      property_status: "disponivel" | "reservado" | "vendido" | "arrendado" | "retirado";
      pipeline_stage:
        | "prospecto"
        | "contactado"
        | "reuniao"
        | "negociacao"
        | "angariado"
        | "perdido"
        | "nao_angariavel";
      energy_class: "A+" | "A" | "B" | "B-" | "C" | "D" | "E" | "F" | "G" | "N/D";
    };
    CompositeTypes: Record<string, never>;
  };
};
