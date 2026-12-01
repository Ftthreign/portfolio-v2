import { defineMiddleware } from "astro:middleware";
import { inspectJwtToken } from "./utils/security";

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
    const tokenState = inspectJwtToken(token);

    if (tokenState === "missing") {
      return context.redirect(`/cms/login?from=${encodeURIComponent(pathname)}`);
    }

    if (
      searchParams.get("error") === "forbidden" ||
      searchParams.get("clearance") === "denied"
    ) {
      return context.redirect(`/403?from=${encodeURIComponent(pathname)}`);
    }

    if (tokenState === "expired") {
      context.cookies.delete("admin_token", { path: "/" });
      return context.redirect(
        `/cms/login?reason=expired&from=${encodeURIComponent(pathname)}`,
      );
    }

    if (tokenState === "malformed") {
      context.cookies.delete("admin_token", { path: "/" });
      return context.redirect(`/403?from=${encodeURIComponent(pathname)}`);
    }
  }

  if (pathname === "/cms/login") {
    const token = context.cookies.get("admin_token")?.value;
    const tokenState = inspectJwtToken(token);

    if (tokenState === "valid") {
      return context.redirect("/cms");
    }

    if (tokenState === "expired" || tokenState === "malformed") {
      context.cookies.delete("admin_token", { path: "/" });
    }
  }

  const response = await next();
  return applySecurityHeaders(response);
});
