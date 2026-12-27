const MAX_LENGTH = 24;

/** Explains an unusable nickname early. The server has the final word. */
export function findNicknameProblem(nickname: string): string | undefined {
  const { length } = nickname.trim();
  if (length === 0) return "Escreva um apelido para entrar.";
  if (length > MAX_LENGTH) {
    return `Use um apelido de até ${MAX_LENGTH} caracteres.`;
  }
  return undefined;
}
