import type {
  AuthenticatedMedusaRequest,
  MedusaNextFunction,
  MedusaResponse,
  MiddlewareRoute,
} from "@medusajs/framework/http"
import { authenticate } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { normalizeEmail, SIGN_IN_PROVIDER } from "../lib/sign-in-code"

/**
 * A new account gets the email its sign-in code was sent to, and no other. Medusa takes any email
 * here, so someone could make an account with another person's email and have that person's guest
 * orders (name, address, phone) filed in it when they're placed (workflows/hooks/link-member-order.ts).
 */
export async function requireOwnEmail(req: AuthenticatedMedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) {
  try {
    const email = (req.body as { email?: unknown } | undefined)?.email
    const logins = await req.scope
      .resolve(Modules.AUTH)
      .listProviderIdentities({ auth_identity_id: req.auth_context.auth_identity_id, provider: SIGN_IN_PROVIDER })
    if (typeof email !== "string" || !logins.some((login) => login.entity_id === normalizeEmail(email)))
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Use the email your sign-in code was sent to.")
    next()
  } catch (error) {
    next(error)
  }
}

// Spread into defineMiddlewares({ routes: [...] }).
export const accountEmailGuardRoutes: MiddlewareRoute[] = [
  {
    matcher: "/store/customers",
    method: ["POST"],
    middlewares: [authenticate("customer", ["session", "bearer"], { allowUnregistered: true }), requireOwnEmail],
  },
]
