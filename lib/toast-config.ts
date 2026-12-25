export const toastContainerProps = {
  position: "top-left" as const,
  rtl: true,
  newestOnTop: true,
  limit: 4,
  autoClose: 5000,
  closeOnClick: true,
  pauseOnHover: true,
  pauseOnFocusLoss: true,
  draggable: true,
  theme: "light" as const,
  toastClassName: "!rounded-app !border !border-app-border !bg-white !font-sans !text-app-foreground !shadow-app-md"
};
