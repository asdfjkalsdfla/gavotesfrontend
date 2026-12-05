declare module "papaparse" {
  interface ParseResult<T = Record<string, string>> {
    data: T[];
    errors: Array<{ message: string }>;
  }
  interface ParseConfig {
    header?: boolean;
  }
  const Papa: {
    parse<T = Record<string, string>>(csvString: string, config?: ParseConfig): ParseResult<T>;
  };
  export default Papa;
}
