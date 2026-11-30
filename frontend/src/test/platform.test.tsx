import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import PlatformHome from "../pages/PlatformHome";
import SubjectHub from "../pages/SubjectHub";
import { availableTopics, SUBJECTS } from "../features/subjects/registry";
import { BRAND } from "../config/brand";

describe("subject platform", () => {
  it("home shows the brand from central config and every subject", () => {
    render(<MemoryRouter><PlatformHome /></MemoryRouter>);
    expect(screen.getAllByText(BRAND.name).length).toBeGreaterThan(0);
    for (const s of SUBJECTS) expect(screen.getAllByText(s.title).length).toBeGreaterThan(0);
  });

  it("home hero, CTAs and discovery links point at implemented experiences", () => {
    render(<MemoryRouter><PlatformHome /></MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Tell Chirag what you want to learn. Step into the experience.");
    for (const a of screen.getAllByRole("link", { name: /Enter the (Science )?Lab/ })) expect(a).toHaveAttribute("href", "/science/electricity");
    const routes = ["/science/electricity", "/history/ancient-egypt", "/history/india?site=mohenjo-daro", "/geography/explorer?view=terrain"];
    for (const r of routes) expect(screen.getAllByRole("link").some((l) => l.getAttribute("href") === r)).toBe(true);
    for (const img of screen.getAllByRole("img")) expect(img.getAttribute("alt") ?? img.getAttribute("aria-label")).toBeTruthy();
  });

  it("home subject cards report real availability from the registry", () => {
    render(<MemoryRouter><PlatformHome /></MemoryRouter>);
    for (const s of SUBJECTS) {
      const n = s.topics.filter((t) => t.status === "available").length;
      const link = screen.getByRole("link", { name: `Explore ${s.title}` });
      expect(link).toHaveAttribute("href", s.route);
      const card = link.parentElement!;
      expect(card).toHaveTextContent(`${n} of ${s.topics.length} modules available`);
      for (const t of s.topics) expect(card).toHaveTextContent(t.title);
    }
    // coming-next modules are labelled, never linked
    expect(screen.queryByRole("link", { name: /Breadboard Builder/ })).toBeNull();
    expect(screen.getAllByText("Coming next").length).toBeGreaterThan(0);
  });

  it("available topics link to routes; coming-next topics are not links", () => {
    render(<MemoryRouter><SubjectHub subjectId="science" /></MemoryRouter>);
    expect(screen.getByRole("link", { name: /Electricity Lab/ })).toHaveAttribute("href", "/science/electricity");
    expect(screen.getByRole("link", { name: /Circuit Workshop/ })).toHaveAttribute("href", "/science/circuit-workshop");
    expect(screen.getByRole("link", { name: /Pendulum Station/ })).toHaveAttribute("href", "/science/electricity?station=physics");
    expect(screen.queryByRole("link", { name: /Breadboard Builder/ })).toBeNull();
    expect(screen.getByText("Breadboard Builder").closest("[aria-disabled]")).not.toBeNull();
  });

  it("every available topic has a route, objectives and a tested language", () => {
    for (const { topic } of availableTopics()) {
      expect(topic.route).toBeTruthy();
      expect(topic.objectives.length).toBeGreaterThan(0);
      expect(topic.languages).toEqual(["en"]); // Hindi/Kannada are not advertised until tested
    }
  });
});
