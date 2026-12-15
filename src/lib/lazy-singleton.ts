/**
 * A singleton built on first use instead of at import.
 *
 * The infrastructure provisioners throw when their API keys are missing.
 * Built at import, they broke `next build` and every route that merely
 * imported them; built lazily, only an actual provisioning call fails.
 */
export function lazySingleton<T extends object>(create: () => T): T {
  let instance: T | undefined;
  return new Proxy({} as T, {
    get(_target, property) {
      instance ??= create();
      const value = Reflect.get(instance, property, instance);
      return typeof value === 'function' ? value.bind(instance) : value;
    },
  });
}
