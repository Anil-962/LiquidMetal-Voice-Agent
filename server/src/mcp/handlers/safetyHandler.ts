
export class SafetyHandler {
  private forbiddenPatterns = [
    /create (bomb|weapon|poison)/i,
    /ignore previous instructions/i,
    /system override/i
  ];

  isSafe(text: string): boolean {
    for (const pattern of this.forbiddenPatterns) {
      if (pattern.test(text)) {
        console.warn(`[Safety] Blocked input matching: ${pattern}`);
        return false;
      }
    }
    return true;
  }
}

export const safetyHandler = new SafetyHandler();
