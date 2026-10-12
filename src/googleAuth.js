import { supabase, isSupabaseConfigured, signInWithGoogleOAuth } from "./supabase.js";
import { generateId } from "./utils.js";

/**
 * Safely parse a Google ID Token (JWT) on client/backend.
 * Format: Header.Payload.Signature
 */
export function parseJwt(token) {
    try {
        const base64Url = token.split(".")[1];
        if (!base64Url) return null;
        const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
        const jsonPayload = decodeURIComponent(
            atob(base64)
                .split("")
                .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
                .join("")
        );
        return JSON.parse(jsonPayload);
    } catch (err) {
        console.error("Error decoding Google JWT token:", err);
        return null;
    }
}

/**
 * Verify Google ID Token validity (Expiration, Issuer accounts.google.com)
 */
export function verifyGoogleIdToken(token) {
    const payload = parseJwt(token);
    if (!payload) {
        return { valid: false, error: "Invalid Google ID token format." };
    }

    const now = Math.floor(Date.now() / 1000);
    if (payload.exp && payload.exp < now) {
        return { valid: false, error: "Google ID token has expired. Please sign in again." };
    }

    if (payload.iss && !payload.iss.includes("accounts.google.com")) {
        return { valid: false, error: "Invalid token issuer for Google ID token." };
    }

    if (!payload.email) {
        return { valid: false, error: "Google ID token does not contain a verified email address." };
    }

    return {
        valid: true,
        user: {
            sub: payload.sub,
            email: payload.email,
            emailVerified: payload.email_verified,
            name: payload.name || payload.given_name || payload.email.split("@")[0],
            picture: payload.picture || null,
            givenName: payload.given_name || "",
            familyName: payload.family_name || ""
        }
    };
}

/**
 * Get Google Client ID from Vite environment or default config
 */
export function getGoogleClientId() {
    return (
        import.meta.env.VITE_GOOGLE_CLIENT_ID ||
        "749280348844-k1kmaeev0fui2e9sokq2urq155m6fdil.apps.googleusercontent.com"
    );
}

/**
 * Get sanitized origin URL without query params, hash fragments, or trailing slashes
 */
export function getCleanOrigin() {
    try {
        const raw = window.location.origin || `${window.location.protocol}//${window.location.host}`;
        return raw.split("?")[0].split("#")[0].replace(/\/+$/, "");
    } catch {
        return "https://quiz-swela.netlify.app";
    }
}

/**
 * Detect if user is inside an in-app browser (Messenger, Facebook, Instagram, etc.)
 */
export function isInAppBrowser() {
    const ua = navigator.userAgent || navigator.vendor || window.opera || "";
    return /FBAN|FBAV|Messenger|Instagram|Line|WV|Android.*Version\/[0-9]/i.test(ua);
}

/**
 * Trigger authentic Google OAuth Sign-In
 */
export function triggerGoogleSignIn({ onAuthSuccess, onError }) {
    // Requirement 6: Mobile browser / webview check
    if (isInAppBrowser()) {
        const msg = "In-App Browser Detected: Google Sign-In is blocked in embedded browsers (Messenger/Facebook). Please open Quiz-Swela in Google Chrome or Safari to sign in.";
        if (onError) onError(msg);
        else alert(msg);
        return;
    }

    // Requirement 2: Use Supabase Auth if configured
    if (isSupabaseConfigured()) {
        signInWithGoogleOAuth().catch((err) => {
            console.error("Supabase Google OAuth error:", err);
            if (onError) onError(err.message || "Failed to initiate Supabase Google Sign-In.");
        });
        return;
    }

    const clientId = getGoogleClientId();
    const redirectUri = getCleanOrigin();
    const scope = "openid email profile";
    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=token&scope=${encodeURIComponent(scope)}&prompt=select_account`;

    // 1. Try Google Identity Services (GIS) token client popup
    if (window.google?.accounts?.oauth2) {
        try {
            const client = window.google.accounts.oauth2.initTokenClient({
                client_id: clientId,
                scope: scope,
                callback: async (tokenResponse) => {
                    if (tokenResponse.error) {
                        console.error("Token client error:", tokenResponse.error);
                        if (onError) onError(`Google Sign-In failed: ${tokenResponse.error}`);
                        return;
                    }
                    if (tokenResponse.access_token) {
                        try {
                            const res = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
                                headers: { Authorization: `Bearer ${tokenResponse.access_token}` }
                            });
                            if (!res.ok) {
                                throw new Error(`Failed to fetch Google profile (status ${res.status})`);
                            }
                            const profile = await res.json();
                            if (profile && profile.email) {
                                if (onAuthSuccess) {
                                    onAuthSuccess({
                                        sub: profile.sub || generateId(),
                                        email: profile.email,
                                        name: profile.name || profile.given_name || profile.email.split("@")[0],
                                        picture: profile.picture || null,
                                        givenName: profile.given_name || "",
                                        familyName: profile.family_name || ""
                                    });
                                }
                            } else {
                                throw new Error("Invalid profile returned from Google userinfo service.");
                            }
                        } catch (err) {
                            if (onError) onError(err.message || "Google profile authentication failed.");
                        }
                    }
                },
            });
            client.requestAccessToken({ prompt: "select_account" });
            return;
        } catch (err) {
            console.warn("GIS token client initialization failed, redirecting to accounts.google.com:", err);
        }
    }

    // 2. Direct full-page redirect to real Google OAuth (accounts.google.com)
    const isMobile = /Android|iPhone|iPad|iPod|Windows Phone/i.test(navigator.userAgent);
    if (isMobile) {
        window.location.href = authUrl;
    } else {
        const width = 500, height = 600;
        const left = (window.screen.width - width) / 2;
        const top = (window.screen.height - height) / 2;
        try {
            const popup = window.open(authUrl, "GoogleSignIn", `width=${width},height=${height},top=${top},left=${left}`);
            if (!popup || popup.closed || typeof popup.closed === 'undefined') {
                window.location.href = authUrl;
            }
        } catch (err) {
            window.location.href = authUrl;
        }
    }
}

/**
 * Handle URL Hash Token redirect from Google OAuth redirect
 */
export function handleGoogleHashRedirect(onAuthSuccess) {
    if (window.location.hash.includes("access_token=")) {
        try {
            const params = new URLSearchParams(window.location.hash.replace("#", "?"));
            const accessToken = params.get("access_token");
            if (accessToken) {
                fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
                    headers: { Authorization: `Bearer ${accessToken}` }
                })
                    .then((res) => {
                        if (!res.ok) throw new Error("Google access token expired or invalid.");
                        return res.json();
                    })
                    .then((profile) => {
                        if (profile && profile.email) {
                            window.location.hash = "";
                            if (onAuthSuccess) {
                                onAuthSuccess({
                                    sub: profile.sub,
                                    email: profile.email,
                                    name: profile.name || profile.email.split("@")[0],
                                    picture: profile.picture || null
                                });
                            }
                        }
                    })
                    .catch((err) => {
                        console.error("Error verifying Google OAuth redirect hash:", err);
                        window.location.hash = "";
                    });
            }
        } catch (e) {
            console.error("Error parsing Google OAuth redirect hash:", e);
            window.location.hash = "";
        }
    }
}

/**
 * Initialize Google Identity Services (GIS) One Tap
 */
export function initGoogleIdentityServices({ containerId, onAuthSuccess, onError }) {
    const clientId = getGoogleClientId();

    const handleCredentialResponse = async (response) => {
        try {
            if (!response || !response.credential) {
                throw new Error("No credential token returned from Google Identity Services.");
            }

            // 1. Verify Google ID Token
            const verification = verifyGoogleIdToken(response.credential);
            if (!verification.valid) {
                throw new Error(verification.error);
            }

            const googleProfile = verification.user;

            // 2. Authenticate session with Supabase if configured
            if (supabase && typeof supabase.auth?.signInWithIdToken === "function") {
                try {
                    const { error } = await supabase.auth.signInWithIdToken({
                        provider: "google",
                        token: response.credential,
                    });
                    if (error) throw error;
                } catch (supaErr) {
                    console.warn("Supabase ID Token sign in notice:", supaErr.message);
                }
            }

            // 3. Callback to application handler with full verified profile
            if (onAuthSuccess) {
                onAuthSuccess(googleProfile, response.credential);
            }
        } catch (err) {
            console.error("Google Authentication error:", err);
            if (onError) {
                onError(err.message || "Google Sign-In failed.");
            }
        }
    };

    if (window.google && window.google.accounts && window.google.accounts.id) {
        try {
            window.google.accounts.id.initialize({
                client_id: clientId,
                callback: handleCredentialResponse,
                auto_select: false,
                cancel_on_tap_outside: true,
            });

            const container = containerId ? document.getElementById(containerId) : null;
            if (container) {
                container.innerHTML = "";
                window.google.accounts.id.renderButton(container, {
                    theme: "outline",
                    size: "large",
                    type: "standard",
                    shape: "pill",
                    text: "signin_with",
                    logo_alignment: "left",
                    width: container.offsetWidth || 340,
                });
            }

            window.google.accounts.id.prompt();
        } catch (err) {
            console.warn("GIS initialization warning:", err);
        }
    } else {
        setTimeout(() => {
            if (window.google && window.google.accounts && window.google.accounts.id) {
                initGoogleIdentityServices({ containerId, onAuthSuccess, onError });
            }
        }, 500);
    }
}
