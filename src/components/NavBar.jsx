import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { isAdminUser } from "../lib/adminAccess";
import SacredMark from "./SacredMark";
export default function NavBar() {
  const { user } = useAuth();
  const { pathname, search } = useLocation();
  const items = [
    ["Feed", "/feed"],
    ["Discover", "/feed?discover=1"],
    ["My Pulses", "/my-pulses"],
    [user ? "Account" : "Sign in", user ? "/profile" : "/splash"],
  ];
  return (
    <>
      <header className="release-header">
        <Link to="/" className="release-brand" aria-label="Pulse home">
          <SacredMark size={30} showRings={false} />
          <span>Pulse</span>
          <small>by Matrixter</small>
        </Link>
        <nav className="release-desktop-nav" aria-label="Main navigation">
          {items.map(([label, href]) => (
            <Link
              key={label}
              to={href}
              aria-current={pathname + search === href ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
          {isAdminUser(user) && <Link to="/admin">Admin</Link>}
        </nav>
        <Link
          className="release-mobile-account"
          to={user ? "/profile" : "/splash"}
        >
          {user ? "Account" : "Sign in"}
        </Link>
      </header>
      <nav className="release-mobile-nav" aria-label="Mobile navigation">
        {items.map(([label, href]) => (
          <Link
            key={label}
            to={href}
            aria-current={
              pathname + search === href ||
              (label === "Feed" &&
                pathname === "/feed" &&
                !search.includes("discover"))
                ? "page"
                : undefined
            }
          >
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}
