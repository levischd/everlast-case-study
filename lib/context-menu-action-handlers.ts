export function bindContextMenuAction(
  action: () => void,
  options?: {
    onBeforeAction?: () => void;
  }
): {
  onClick: () => void;
} {
  return {
    onClick: () => {
      options?.onBeforeAction?.();
      action();
    },
  };
}
