import { defineMiddleware } from "astro:middleware";

export const onRequest = defineMiddleware((context, next) => {
  const { pathname } = context.url;

  if (pathname.startsWith("/cms") && pathname !== "/cms/login") {
    const token = context.cookies.get("admin_token")?.value;
    if (!token) {
      return context.redirect("/cms/login");
    }
  }

  return next();
});
