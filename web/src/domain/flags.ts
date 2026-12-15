export type FlagSeverity = 'info' | 'warning' | 'error';

export type FlagCode =
  | 'not_configured'
  | 'api_error'
  | 'rate_limited'
  | 'unavailable_on_plan'
  | 'stale'
  | 'missing_environmental_data'
  | 'incompatible_boundary'
  | 'incompatible_period'
  | 'demo_data';

export interface DataQualityFlag {
  code: FlagCode;
  severity: FlagSeverity;
  subject: string;
  message: string;
}
