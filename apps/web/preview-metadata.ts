export function validateBuildSha(value: string | undefined): string {
  return value && value.length === 40 && /^[a-f0-9]+$/i.test(value) ? value.toLowerCase() : "";
}
