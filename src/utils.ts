export function intersectAddressArray(
  addrsA: string[],
  addrsB: string[],
): string[] {
  return addrsA.filter((addr) => addrsB.includes(addr));
}

export function sleep(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
