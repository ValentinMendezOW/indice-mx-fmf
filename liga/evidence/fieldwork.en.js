window.FMF_FIELDWORK_EN = {
  "dimensions": [
    {
      "id": "cartera",
      "title": "Portfolio and accountability",
      "owner": "Executive leadership and CITEC",
      "question": "Who can expand, renegotiate or discontinue an AI service?",
      "artifact": "Contract and pilot portfolio, annual cost, budget owner and minutes of the latest decision.",
      "test": "Pick two overlapping services. Trace each invoice to its users and the decision it supports.",
      "metric": "Services with a recorded cost, accountable owner and outcome review / active services.",
      "decision": "Consolidate duplicate licenses. Prioritize investments when the owner can identify the decision they will improve."
    },
    {
      "id": "datos",
      "title": "Data quality and exchange",
      "owner": "CITEC and club sports intelligence leads",
      "question": "Do national-team staff receive a usable performance record on time?",
      "artifact": "Upload logs for four consecutive matchweeks, identifier catalogue and an authorized export from two clubs.",
      "test": "Reconcile match, player, minutes and units. Count late submissions, duplicates and records requiring manual correction.",
      "metric": "Valid uploads within 24 hours / expected uploads. Also measure reconciliation time.",
      "decision": "Fix identifiers and exports at source before purchasing another analysis tool."
    },
    {
      "id": "adopcion",
      "title": "Adoption by coaching staff",
      "owner": "CITEC, national-team coaches and analysts",
      "question": "Which AI-assisted output does a coach use when preparing a match?",
      "artifact": "Two recent reports with review history, activity logs by role and the technical meeting agenda.",
      "test": "Trace one report from event or footage to the coach’s decision. Repeat with a second analyst.",
      "metric": "Reports used in meetings / reports delivered. Median minutes to approval, including review.",
      "decision": "Extend to another national team if the workflow can be repeated at the same quality in less time."
    },
    {
      "id": "control",
      "title": "Rights and oversight",
      "owner": "Legal, Data Protection and the workflow owner",
      "question": "Can the team establish its right to use the inputs and correct an erroneous output?",
      "artifact": "Authorized purpose, data and video rights, current permissions, an example correction and its record.",
      "test": "Trace a pilot source to its recipients, purpose, reviewer and the process for withdrawal or correction.",
      "metric": "Inputs with verified purpose and permissions / pilot inputs. Sensitive outputs reviewed / sensitive outputs.",
      "decision": "Remove inputs with unverified rights and assign human review before the next trial."
    },
    {
      "id": "personas",
      "title": "In-house capability",
      "owner": "Coach Education, CITEC and club analysts",
      "question": "Can the team repeat the work without supplier assistance?",
      "artifact": "Operating guide, common failure examples, training materials and the internal support owner.",
      "test": "Ask a new and an experienced user to complete the same case. Observe where they seek help and which errors they catch.",
      "metric": "Tasks accepted without assistance / tasks attempted, by role. Support minutes per task.",
      "decision": "Invest in training or simplify steps where supplier dependency makes the workflow hard to repeat."
    },
    {
      "id": "valor",
      "title": "Return and attribution",
      "owner": "Finance, Commercial and the workflow owner",
      "question": "What income, savings or quality improvement can the team attribute to the change?",
      "artifact": "Full process cost, sales records or approved outputs and a comparable baseline from the same period.",
      "test": "Include licenses, integration, review and corrections. Compare with the current process and record changes in opponent, venue or inventory.",
      "metric": "Incremental margin collected per activation or full cost per approved output, depending on the workflow.",
      "decision": "Fund expansion when improvement holds at full cost and an owner takes responsibility for the result."
    }
  ],
  "pilots": [
    {
      "id": "visoria",
      "title": "El Camino follow-up",
      "owner": "Youth national teams and El Camino coordinators",
      "value": "Direct new visits to regions with coverage gaps and retrieve cases needing a second observation in time.",
      "baseline": "Days 1–30. Agree the follow-up trigger, deadline and permissions. Use aggregate records to measure the proportion of second observations and coordination time by age group, region and girls’ or boys’ pathway.",
      "test": "Days 31–60. In two regions, compare the existing workflow with an assisted summary of follow-up tasks. The scout validates the observation; the coordinator confirms outstanding actions and dates.",
      "gate": "Days 61–90. Continue if more agreed follow-ups take place on time without increasing missed follow-ups in any pathway or region. Check that coordination savings cover the cost of review.",
      "control": "Scouts decide whom to observe, invite or call up. Use aggregate data in the public demonstration and authorized youth records only in the internal pilot."
    },
    {
      "id": "deportivo",
      "title": "Opponent briefing",
      "owner": "National Teams leadership and CITEC",
      "value": "Free analyst time for training preparation and video sessions.",
      "baseline": "Days 1–30. Time clip selection, writing, review and corrections in the current report. Record licenses and staff hours per accepted report.",
      "test": "Days 31–60. Prepare 20 play notes using both methods. Alternate the order and analysts. A reviewer checks the note against the footage and source event.",
      "gate": "Days 61–90. Proposed targets are 19 of 20 notes accepted at first review and at least a 30% reduction in median total time. Repeat with another analyst before expanding.",
      "control": "The coach makes the decision. Label alternative passes as hypotheses and stop the trial if video rights are missing."
    },
    {
      "id": "comercial",
      "title": "National-team sponsorship",
      "owner": "FMF Commercial, Finance and the national-team rights lead",
      "value": "Sell inventory at a margin and verify delivery of the activation purchased by the sponsor.",
      "baseline": "Days 1–30. Select a national-team asset that FMF has the right to sell. Collect prices paid, discounts, costs and proof of delivery for comparable activations.",
      "test": "Days 31–60. Test assisted and usual proposals on comparable inventory. Record opponent, venue, capacity and customer type. Retain rejected proposals.",
      "gate": "Days 61–90. Compare margin collected per eligible opportunity, including unsold opportunities, and delivery compliance. Expand if incremental margin covers operations, sales and technology. Extend the test if the sample is insufficient.",
      "control": "Confirm FMF’s rights by territory, medium and date. Liga MX fixtures illustrate the method. Include their revenue only where a contract allocates it to the federation."
    },
    {
      "id": "archivo",
      "title": "Archive licensing",
      "owner": "Content, Legal and Commercial",
      "value": "Retrieve usable clips faster and turn third-party requests into billable licenses.",
      "baseline": "Days 1–30. Select real search requests and document search time, territorial rights, expiry and paid sales where available.",
      "test": "Days 31–60. Find the same material using assisted tagging and the existing catalogue. An editor checks identity, event, quality and rights for each delivered clip.",
      "gate": "Days 61–90. Require verified rights on every delivery. Compare cost per approved clip and recognize licensing margin when payment is received.",
      "control": "Record territorial, time and use restrictions. Exclude clips with uncertain rights from the commercial catalogue."
    }
  ],
  "comparisons": [
    {
      "peer": "bel-rbfa-boletos",
      "mexico": "mx-fan-engagement",
      "measure": "Tickets bought per 1,000 eligible fans contacted, compared with a control audience.",
      "caveat": "Match channel, price, opponent and venue. Attendance at two different games cannot establish the effect of targeting."
    },
    {
      "peer": "eng-fa-preparacion",
      "mexico": "mx-ai-pro",
      "measure": "Median minutes per approved opponent report, including human review.",
      "caveat": "Use the same output, video coverage and acceptance criteria. Separate computing time from staff time."
    },
    {
      "peer": "ven-fvf-visoria",
      "mexico": "mx-el-camino",
      "measure": "Players with documented follow-up after first observation / players eligible for follow-up, by region, age and pathway.",
      "caveat": "The FVF documents data capture and FMF a scouting program. Match the period, eligible population and follow-up criteria. Registered players may still await a second observation."
    },
    {
      "peer": "ita-figc-resumenes",
      "mexico": "mx-contenidos",
      "measure": "Matches with highlights approved and published within the editorial window / matches with available rights.",
      "caveat": "Italy documents a competition and Mexico a club. Match pathway, rights and fixture count before comparing."
    },
    {
      "peer": "usa-ussf-derechos",
      "mexico": "mx-contenidos",
      "measure": "Cost per located clip with verified rights and margin collected per license.",
      "caveat": "Owned-channel publication and license sales are distinct workflows. Verify the rights needed to move between them."
    },
    {
      "peer": "bra-cbf-arbitraje",
      "mexico": "mx-arbitraje",
      "measure": "Median seconds from alert to resolution. Separate reviews requiring human correction.",
      "caveat": "Match start and end definitions, incident type and camera coverage. Review discrepancies with the referee."
    },
    {
      "peer": "deu-dfb-torneos",
      "mexico": "mx-el-camino",
      "measure": "Time until a scout records the second observation and share of complete records by age group.",
      "caveat": "The DFB documents a video tool; El Camino documents scouting sessions. To test video assistance in Mexico, match the task, recording quality and authorized uses."
    },
    {
      "peer": "bra-cbf-femenil",
      "mexico": "mx-sportian",
      "measure": "Women’s leagues actively monitored and players with reviewed reports before a call-up.",
      "caveat": "Verify active modules, licenses and minutes covered per league. A contract establishes access. Usage frequency requires records."
    },
    {
      "peer": "jpn-jfa-formacion",
      "mexico": "mx-citec",
      "measure": "Coaches or analysts completing a task unassisted after 30 days / participants trained.",
      "caveat": "Japan publishes coach training. CITEC coordinates suppliers and users. Match the task and role when testing skill transfer."
    }
  ],
  "references": [
    {
      "publisher": "NIST",
      "title": "AI Risk Management Framework 1.0 · functions and outcomes",
      "date": "2023",
      "url": "https://airc.nist.gov/airmf-resources/airmf/5-sec-core/"
    },
    {
      "publisher": "FIFA",
      "title": "EPTS · tracking data exchange format",
      "date": "2026",
      "url": "https://inside.fifa.com/en/innovation/standards/epts/research-development-epts-standard-data-format"
    },
    {
      "publisher": "FIFPRO",
      "title": "Charter of Player Data Rights for professional footballers",
      "date": "2022",
      "url": "https://www.fifpro.org/en/articles/2022/09/charter-of-player-data-rights-launched-for-professional-footballers"
    }
  ],
  "governance": {
    "title": "Which decisions belong to the federation?",
    "body": "FMF directs the national teams, including the youth teams, and coordinates areas such as officiating and coach education. On 23 April 2026 the clubs approved a new governance model for Liga MX. In July the FMF commissioner explained that the new civil association had been constituted within the federation’s legal framework, with the 18 clubs and FMF as members. Competition decisions, league commercial contracts and each club’s operations have different owners. To attribute a benefit to FMF, identify the decision it makes and the share of revenue or savings it receives.",
    "sources": [
      {
        "publisher": "FMF",
        "title": "Decisions of the Liga MX Club Assembly",
        "date": "23 Apr 2026",
        "url": "https://x.com/FMF/status/2047446307485241427"
      },
      {
        "publisher": "TV Azteca · Mikel Arriola",
        "title": "The FMF commissioner explains Liga MX’s civil association",
        "date": "24 Jul 2026",
        "url": "https://www.tvazteca.com/aztecadeportes/quien-francisco-iturbide-nuevo-presidente-ejecutivo-liga-bbva-mx/"
      },
      {
        "publisher": "FMF",
        "title": "National teams, sports development, commissions and education",
        "date": "Undated",
        "url": "https://fmf.mx/sobre-la-federacion-mexicana-de-futbol"
      }
    ]
  }
};
