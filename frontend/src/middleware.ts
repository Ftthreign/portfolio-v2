import { defineMiddleware } from "astro:middleware";

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname, searchParams } = context.url;

  const applySecurityHeaders = (response: Response): Response => {
    response.headers.set("X-Content-Type-Options", "nosniff");
    response.headers.set("X-Frame-Options", "SAMEORIGIN");
    response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    return response;
  };

  if (searchParams.get("forbidden") === "true") {
    return context.redirect(`/403?from=${encodeURIComponent(pathname)}`);
  }

  if (pathname.startsWith("/cms") && pathname !== "/cms/login") {
    const token = context.cookies.get("admin_token")?.value;

    if (!token) {
      return context.redirect(`/cms/login?from=${encodeURIComponent(pathname)}`);
    }

    if (
      searchParams.get("error") === "forbidden" ||
      searchParams.get("clearance") === "denied"
    ) {
      return context.redirect(`/403?from=${encodeURIComponent(pathname)}`);
    }

    const tokenParts = token.split(".");
    if (tokenParts.length !== 3) {
      context.cookies.delete("admin_token", { path: "/" });
      return context.redirect(`/403?from=${encodeURIComponent(pathname)}`);
    }
  }

  if (pathname === "/cms/login") {
    const token = context.cookies.get("admin_token")?.value;
    if (token && token.split(".").length === 3) {
      return context.redirect("/cms");
    }
  }

  // Proceed with request pipeline and apply security headers
  const response = await next();
  return applySecurityHeaders(response);
});
