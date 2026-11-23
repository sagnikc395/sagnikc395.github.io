import React from "react";
import { Link, useLocation } from "react-router-dom";
import { hasReadingList } from "../sections";
import { CV } from "../site";
import SearchPalette from "./SearchPalette";
import ThemeToggle from "./ThemeToggle";

// Notes stay out of the nav on purpose: they hang off the reading list, which
// is where someone looking for them is already standing.
const links = [
  { name: "Research", href: "/research" },
  { name: "Engineering", href: "/engineering" },
  { name: "Writing", href: "/blog" },
  ...(hasReadingList ? [{ name: "Reading", href: "/reading-list" }] : []),
];

const external = [{ name: "CV", href: CV }];

const Header: React.FC = () => {
  const { pathname } = useLocation();

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="wrap site-header">
      <h1>
        <Link to="/">Sagnik Chatterjee</Link>
      </h1>

      <nav className="site-nav">
        {links.map((link, index) => (
          <React.Fragment key={link.href}>
            {index > 0 && (
              <span className="sep" aria-hidden="true">
                |
              </span>
            )}
            <Link
              to={link.href}
              aria-current={isActive(link.href) ? "page" : undefined}
            >
              {link.name}
            </Link>
          </React.Fragment>
        ))}
        {external.map((link) => (
          <React.Fragment key={link.href}>
            <span className="sep" aria-hidden="true">
              |
            </span>
            <a href={link.href} rel="external">
              {link.name}
            </a>
          </React.Fragment>
        ))}
        <span className="sep" aria-hidden="true">
          |
        </span>
        <SearchPalette />
        <span className="sep" aria-hidden="true">
          |
        </span>
        <ThemeToggle />
      </nav>
    </header>
  );
};

export default Header;
