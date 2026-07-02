declare module "bun:test" {
  export const describe: (
    name: string,
    callback: () => void | Promise<void>
  ) => void;

  export const expect: (value: unknown) => {
    rejects: {
      toMatchObject: (expected: unknown) => Promise<void>;
    };
    not: {
      toThrow: (expected?: unknown) => void;
    };
    toBe: (expected: unknown) => void;
    toEqual: (expected: unknown) => void;
    toHaveLength: (expected: number) => void;
    toMatchObject: (expected: unknown) => void;
    toThrow: (expected?: unknown) => void;
  };

  export const test: (
    name: string,
    callback: () => void | Promise<void>
  ) => void;
}
