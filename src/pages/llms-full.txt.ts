import { CORE, markdownUrl } from "@/config/llms";
import { getArticles, getLandings, getProjects } from "@/assets/scripts/utils/api/data";

export async function GET() {
  const [projects, articles, landings] = await Promise.all([
    getProjects().catch(() => [] as any[]),
    getArticles().catch(() => [] as any[]),
    getLandings().catch(() => [] as any[]),
  ]);

  const categories = ["design", "development", "photography"];
  const projectSections = categories
    .filter((cat) => (projects ?? []).some((project: any) => project?.category === cat))
    .map((cat) => {
      const items = (projects ?? [])
        .filter((project: any) => project?.category === cat)
        .map(
          (project: any) =>
            `- [${project?.name}](${markdownUrl(
              `/projects/${cat}/${project?.seoSlug?.current}`
            )})`
        )
        .join("\n");
      return `### ${cat}\n${items}`;
    })
    .join("\n\n");

  const articlesSection = (articles ?? [])
    .map((article: any) => {
      const date = article?._createdAt
        ? new Date(article._createdAt).toISOString().split("T")[0]
        : "";
      return `- [${article?.title}](${markdownUrl(
        `/blog/${article?.seoSlug?.current}`
      )})${date ? ` (${date})` : ""}`;
    })
    .join("\n");

  const landingsSection = (landings ?? [])
    .map((landing: any) => `- [${landing?.name}](${markdownUrl(landing?.seoSlug?.current)})`)
    .join("\n");

  const body = `${CORE}
${projectSections ? `\n## Projects\n${projectSections}` : ""}
${articlesSection ? `\n## Articles\n${articlesSection}` : ""}
${landingsSection ? `\n## Landing pages\n${landingsSection}` : ""}

## Frequently Asked Questions (FAQ) 

### What services does Donaël Walter offer as a Design Engineer?
Donaël Walter provides a unified hybrid workflow spanning brand identity design, UI/UX design systems in Figma, and high-performance frontend engineering. His preferred stack is Astro + Sanity, and he also ships Next.js, React, Three.js, GSAP, and Tailwind CSS builds. When a project calls for it, he adapts to no-code tools (Webflow, Framer) and WordPress themes.

### Does Donaël Walter offer recurring retainer contracts? 
Yes. Donaël offers a Design & Engineering Retainer (from US$5,000 / ≈ €4,600 per month) for agencies at capacity and product teams shipping faster than they can polish. A reserved monthly bucket covers identity refreshes, interface design, UI sanding, micro-interactions, and new modules, with an async request queue (one active task at a time), monthly performance and accessibility regression checks, and AI governance setup. Month-to-month, cancel anytime; unused capacity expires each cycle.

### What is the Core Experience & Launch Sprint?
For 0→1 launches and complete front-end handovers, Donaël ships 5–8 production surfaces in 3–6 weeks: visual identity and interface design in Figma when needed, a W3C DTCG token system wired to Tailwind v4, and a production build in Astro or Next.js + TypeScript, guaranteed at INP under 35ms, CLS 0.000, and WCAG 2.2 AA.

### What is the Design Engineering Audit?
A paid diagnostic (from US$2,500 / ≈ €2,300, 5 business days) for teams losing users and not knowing why: performance teardown, WCAG 2.2 AA gap list, front-end architecture review, one production-ready fix on a live preview, and a costed, prioritized roadmap.

### What performance benchmarks and quality standards are guaranteed? 
All development deliverables target Core Web Vitals optimization (sub-2.5s LCP), 90+ Lighthouse audit scores, WCAG AA accessibility compliance, and stable 60 FPS WebGL canvas rendering.

### What are the timezone and remote working conditions? 
Donaël is based in Lyon, France (CET/CEST timezone) and operates remotely with startups and digital agencies globally. 

### How do teams lock in retainer spots or request a consultation? 
Retainer availability is strictly capped to ensure craft quality. Teams can book a discovery brief by emailing contact@donaelwalter.com.
`;

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}