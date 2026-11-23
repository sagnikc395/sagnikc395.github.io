import React from "react";
import { lastUpdated } from "../updated";
import { CV, EMAIL, GITHUB, LINKEDIN, SCHOLAR } from "../site";
import { formatTime } from "../utils";

const Footer: React.FC = () => {
  return (
    <footer className="wrap site-footer">
      <p>
        <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
        {" · "}
        <a rel="external" href={GITHUB}>
          GitHub
        </a>
        {" · "}
        <a rel="external" href={LINKEDIN}>
          LinkedIn
        </a>
        {" · "}
        <a rel="external" href={SCHOLAR}>
          Google Scholar
        </a>
        {" · "}
        <a rel="external" href={CV}>
          CV
        </a>
      </p>
      {lastUpdated && (
        <p className="muted">
          Last updated: {formatTime("%B %Y", lastUpdated)}.
        </p>
      )}
    </footer>
  );
};

export default Footer;
