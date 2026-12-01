import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { deskLanding } from "./desk-model";

/** Intercept only the sign-in's default dealer destination; explicit next links remain untouched. */
export default function DealerLandingRedirect() {
  const location = useLocation();
  const navigate = useNavigate();
  const previous = useRef({ pathname: location.pathname, search: location.search });
  useEffect(() => {
    const before = previous.current;
    previous.current = { pathname: location.pathname, search: location.search };
    if (deskLanding(before.pathname, location.pathname, new URLSearchParams(before.search).get("next"))) {
      navigate("/portal/desk", { replace: true });
    }
  }, [location.pathname, location.search, navigate]);
  return null;
}