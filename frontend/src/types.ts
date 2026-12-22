export type Field = {
  id: number;
  name: string;
  area: number;
  soil: string;
  notes: string;
};
export type Crop = {
  id: number;
  name: string;
  family: string;
  gap: number;
  color: string;
};
export type Planting = {
  id: number;
  field: number;
  crop: number;
  year: number;
  status: "planned" | "actual";
  notes: string;
  warnings: string[];
};
export type Summary = {
  year: number;
  total_area: number;
  assigned_area: number;
  free_area: number;
  actual_area: number;
  field_count: number;
  assigned_count: number;
  warning_count: number;
  distribution: { id: number; name: string; area: number; color: string }[];
};
export type Data = {
  fields: Field[];
  crops: Crop[];
  plantings: Planting[];
  summary: Summary;
};
export type Kind = "fields" | "crops" | "plantings";
