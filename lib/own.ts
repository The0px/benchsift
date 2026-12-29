// Une clé venue d'une source peut valoir « constructor » ou « __proto__ » : un accès direct rendrait alors un membre d'Object.prototype.
export function own<T>(table: Readonly<Record<string, T>>, key: string): T | undefined {
  return Object.hasOwn(table, key) ? table[key] : undefined;
}
