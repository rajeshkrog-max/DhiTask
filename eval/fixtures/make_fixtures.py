"""
Regenerates the sample PDFs in eval/fixtures/ (you normally do NOT need to run this;
the PDFs are committed). Requires: python3, playwright (with Chrome), Pillow.

    python3 eval/fixtures/make_fixtures.py

Each sample imitates one kind of material students upload:
- typed short notes, a textbook-style chapter, a formula-heavy chapter,
- a multi-section prose chapter (many topics to group well),
- Hindi/English mixed notes, a question bank,
- handwritten notes as an image-only scan (forces OCR),
- a coaching module with ads and an index page (must be ignored).

All text is original, written for this test set.
"""
import io
import pathlib

from PIL import Image
from playwright.sync_api import sync_playwright

OUT = pathlib.Path(__file__).parent
CSS = """
body{font-family:'DejaVu Sans',Arial,sans-serif;font-size:12.5px;line-height:1.55;color:#111;margin:0}
.page{padding:48px 56px;page-break-after:always}
h1{font-size:22px;margin:0 0 10px} h2{font-size:16px;margin:18px 0 6px} h3{font-size:14px;margin:12px 0 4px}
table{border-collapse:collapse;width:100%;margin:8px 0} td,th{border:1px solid #888;padding:5px 7px;vertical-align:top}
.ad{border:3px dashed #c00;padding:24px;text-align:center;font-size:18px}
.two{column-count:2;column-gap:28px}
"""


def pages_html(pages, extra_css=""):
    body = "".join(f'<div class="page">{p}</div>' for p in pages)
    return f"<html><head><meta charset='utf-8'><style>{CSS}{extra_css}</style></head><body>{body}</body></html>"


SAMPLES = {}

SAMPLES["bio-photosynthesis-notes"] = [
    """<h1>Photosynthesis: Quick Revision Notes</h1>
<h2>What is photosynthesis?</h2>
<p>Green plants make glucose from carbon dioxide and water using light energy. Oxygen is released as a by-product.
Overall equation: 6CO2 + 6H2O + light energy → C6H12O6 + 6O2. It happens in chloroplasts, mainly in leaf mesophyll cells.</p>
<h2>Pigments</h2>
<p>Chlorophyll a is the main pigment. Chlorophyll b and carotenoids are accessory pigments that widen the range of light absorbed
and pass energy to chlorophyll a. Chlorophyll absorbs blue and red light best and reflects green.</p>
<h2>Two stages</h2>
<table><tr><th>Stage</th><th>Site</th><th>Needs</th><th>Produces</th></tr>
<tr><td>Light reactions</td><td>Thylakoid membranes (grana)</td><td>Light, water</td><td>ATP, NADPH, O2</td></tr>
<tr><td>Calvin cycle</td><td>Stroma</td><td>ATP, NADPH, CO2</td><td>Sugar (G3P → glucose)</td></tr></table>
<h2>Light reactions</h2>
<p>Light excites electrons in photosystem II. Water is split (photolysis): 2H2O → 4H+ + 4e- + O2, so the oxygen we breathe
comes from water, not from carbon dioxide. Electrons pass along an electron transport chain to photosystem I and finally reduce NADP+ to NADPH.
The flow of electrons pumps protons into the thylakoid space; protons flowing back through ATP synthase make ATP (chemiosmosis).</p>""",
    """<h2>Calvin cycle</h2>
<p>1. Carbon fixation: the enzyme RuBisCO attaches CO2 to the 5-carbon sugar RuBP, giving two molecules of 3-PGA.<br>
2. Reduction: ATP and NADPH convert 3-PGA into G3P. Some G3P leaves the cycle to make glucose and sucrose.<br>
3. Regeneration: the remaining G3P is rearranged, using ATP, to rebuild RuBP. Six turns of the cycle make one glucose.</p>
<h2>C4 plants</h2>
<p>Maize and sugarcane first fix CO2 into a 4-carbon acid in mesophyll cells, then release it in bundle sheath cells (Kranz anatomy).
This keeps CO2 high around RuBisCO and reduces photorespiration in hot, dry conditions.</p>
<h2>Factors affecting the rate</h2>
<p>Light intensity, CO2 concentration and temperature. The rate is limited by whichever factor is in shortest supply
(Blackman's law of limiting factors). Very high temperature denatures enzymes and lowers the rate.</p>""",
]

SAMPLES["physics-laws-of-motion"] = [
    """<h1>Chapter 5: Laws of Motion</h1>
<h2>5.1 Inertia and Newton's first law</h2>
<p>A body stays at rest or in uniform motion in a straight line unless an external unbalanced force acts on it. This tendency to resist
a change in its state of motion is called inertia. Mass is the measure of inertia: a loaded truck is harder to start or stop than a bicycle.
Passengers jerk forward when a bus brakes suddenly because their bodies tend to keep moving.</p>
<h2>5.2 Momentum</h2>
<p>Linear momentum p = mv is a vector in the direction of velocity. Its SI unit is kg m/s. A cricket ball and a bullet can have the
same momentum if the smaller mass moves much faster.</p>""",
    """<h2>5.3 Newton's second law</h2>
<p>The rate of change of momentum equals the applied force: F = dp/dt. For constant mass, F = ma. One newton is the force that gives a
1 kg mass an acceleration of 1 m/s². Impulse J = F × Δt = Δp; a fielder pulls hands back while catching to increase Δt and reduce the force.</p>
<h3>Worked example</h3>
<p>A 2 kg block accelerates at 3 m/s² on a smooth floor. Net force = 2 × 3 = 6 N.</p>
<h2>5.4 Newton's third law</h2>
<p>To every action there is an equal and opposite reaction. Action and reaction act on different bodies, so they never cancel each other.
A rocket pushes exhaust gases backward and the gases push the rocket forward.</p>""",
    """<h2>5.5 Conservation of momentum</h2>
<p>If no external force acts on a system, its total momentum stays constant. When a gun fires, the bullet goes forward and the gun recoils
backward: m₁v₁ + m₂v₂ = 0, so the recoil speed is smaller because the gun is heavier.</p>
<h2>5.6 Friction</h2>
<p>Friction opposes relative motion between surfaces in contact. Static friction adjusts up to a maximum f = μs N; kinetic friction
f = μk N is usually smaller, which is why it is harder to start pushing a box than to keep it moving. Rolling friction is much smaller than
sliding friction, which is why wheels and ball bearings help. Friction is necessary for walking and braking.</p>
<h2>5.7 Circular motion</h2>
<p>A body moving in a circle needs a centripetal force mv²/r towards the centre. On a flat road friction provides it; roads are banked so
that a component of the normal reaction helps, allowing safer turns at higher speeds.</p>""",
]

SAMPLES["chem-chemical-reactions"] = [
    """<h1>Chemical Reactions and Equations (Class 10)</h1>
<h2>Balancing equations</h2>
<p>Mass is neither created nor destroyed, so a balanced equation has the same number of atoms of each element on both sides.
Example: Fe + H2O → Fe3O4 + H2 is balanced as 3Fe + 4H2O → Fe3O4 + 4H2. State symbols (s), (l), (g), (aq) show the physical state.</p>
<h2>Combination reaction</h2>
<p>Two or more substances form one product: CaO + H2O → Ca(OH)2 (slaked lime). This reaction releases a lot of heat, so it is exothermic.</p>
<h2>Decomposition reaction</h2>
<p>One substance breaks into simpler ones using heat, light or electricity. 2FeSO4 → Fe2O3 + SO2 + SO3 on heating;
2AgCl → 2Ag + Cl2 in sunlight (used in black and white photography); electrolysis of water gives hydrogen and oxygen in a 2:1 volume ratio.</p>""",
    """<h2>Displacement reaction</h2>
<p>A more reactive metal displaces a less reactive one from its salt solution: Fe + CuSO4 → FeSO4 + Cu. The blue solution turns pale green
and a brown coating forms on the iron nail.</p>
<h2>Double displacement reaction</h2>
<p>Ions are exchanged between two compounds: Na2SO4 + BaCl2 → BaSO4 + 2NaCl. The white insoluble BaSO4 is a precipitate.</p>
<h2>Oxidation and reduction</h2>
<p>Oxidation is gain of oxygen or loss of hydrogen; reduction is loss of oxygen or gain of hydrogen. In CuO + H2 → Cu + H2O, copper oxide is
reduced and hydrogen is oxidised. Reactions in which both happen are called redox reactions.</p>
<h2>Effects of oxidation in daily life</h2>
<p>Corrosion: iron rusts when exposed to moist air; painting and galvanising prevent it. Rancidity: oils and fats in food get oxidised and smell
bad; antioxidants and nitrogen-filled chip packets slow it down.</p>""",
]

LONG_SECTIONS = [
    ("Background", "By the 1850s the East India Company controlled most of the subcontinent through direct annexation and alliances with princely states. Its expansion produced resentment among rulers, landholders, peasants, artisans and soldiers alike. Historians describe the events of 1857 as the result of many grievances that built up over a century rather than a single cause. Company rule had changed land revenue, courts, trade and the army, and each change created a group that felt it had lost status, income or security. These groups did not always share the same aims, which later shaped the course of the revolt."),
    ("Political causes", "The Doctrine of Lapse, applied under Lord Dalhousie, allowed the Company to annex a state if its ruler died without a natural male heir; adopted sons were not recognised. Satara, Jhansi and Nagpur were taken this way. Awadh was annexed in 1856 on the charge of misgovernment even though its nawab had been a loyal ally. The pension of Nana Saheb, adopted son of the last Peshwa, was stopped. The Mughal emperor was told that his successors would lose the title and the palace at Delhi. These steps convinced many ruling families that the Company could not be trusted to keep treaties."),
    ("Economic causes", "High land revenue demands under new settlements pushed many peasants into debt, and land often passed to moneylenders and merchants when dues were not paid. Old landholding families, the taluqdars of Awadh, lost villages under the summary settlement of 1856. Indian handicrafts suffered as machine-made British cloth entered the market while Indian goods faced heavy duties in Britain. Artisans who had depended on courts and nobles lost patrons when those states were annexed. Economic distress therefore spread across both rural and urban society."),
    ("Social and religious causes", "Many Indians feared that British reforms threatened their customs and religion. Laws such as the abolition of sati, the Hindu Widow Remarriage Act of 1856 and the activities of missionaries were seen by some as interference. A law of 1850 allowed converts to inherit ancestral property, which conservative groups opposed. Western education and the railways and telegraph were viewed with suspicion by sections of society. Rumours that the government wanted to convert Indians to Christianity spread quickly in this atmosphere."),
    ("Military causes", "Indian soldiers, or sepoys, formed the large majority of the Company's army but could not rise above junior ranks and were paid far less than British soldiers. The General Service Enlistment Act of 1856 required new recruits to serve overseas if ordered, which many high-caste soldiers believed would cost them their caste. Allowances for service outside their home regions were withdrawn. The annexation of Awadh, home of many Bengal Army sepoys, hurt their families directly. The army that had built the empire was therefore deeply unhappy."),
    ("The immediate cause", "The new Enfield rifle required soldiers to bite open greased cartridges. A rumour spread that the grease was made from cow and pig fat, offensive to both Hindus and Muslims. At Barrackpore in March 1857, Mangal Pandey attacked his officers and was executed. On 10 May 1857 sepoys at Meerut, angry at the punishment of comrades who refused the cartridges, rose in revolt, freed the prisoners and marched to Delhi. There they proclaimed the aged Bahadur Shah Zafar as emperor of Hindustan, giving the rising a symbolic leader."),
    ("Spread and leaders", "The revolt spread across north and central India. Nana Saheb led at Kanpur with his commander Tantia Tope, Begum Hazrat Mahal at Lucknow, Rani Lakshmibai at Jhansi, Kunwar Singh in Bihar and Khan Bahadur Khan at Bareilly. Peasants and local landholders joined in many districts of Awadh and western Bihar. Large parts of south India, Punjab and Bengal remained quiet, and many princes and landlords stayed loyal to the Company. The rebels lacked a single command, a common plan and modern weapons, while the Company controlled the telegraph and could move troops by rail and river."),
    ("Suppression", "Delhi was recaptured in September 1857 and Bahadur Shah Zafar was exiled to Rangoon. Lucknow, Kanpur and Jhansi fell during 1858. Rani Lakshmibai died fighting near Gwalior in June 1858 and Tantia Tope was captured and executed in 1859. The suppression was harsh, with mass executions and the burning of villages. By the end of 1859 British authority had been fully restored, but the scale of the rising had shaken the confidence of the rulers."),
    ("Nature of the revolt", "Historians have debated what to call the events of 1857. Some British writers described it as a mere sepoy mutiny. V. D. Savarkar called it the First War of Indian Independence. Others see it as a feudal reaction by dispossessed rulers, or as a popular revolt with strong peasant participation in some regions. Most modern historians agree that it began as a military mutiny but became a wider civil rebellion in several areas, even though it did not have a national programme."),
    ("Consequences", "The Government of India Act of 1858 ended Company rule; power passed to the British Crown and a Secretary of State for India. The Governor-General became the Viceroy. Queen Victoria's Proclamation promised to respect Indian princes and religious customs and to end annexations. The army was reorganised: the proportion of European soldiers increased, artillery stayed in British hands and regiments were mixed to prevent unity. The British also became more cautious about social reform and relied more on princes and landlords as allies."),
    ("Significance", "Although it failed, the revolt became a powerful memory for later nationalists. It showed that people of different religions could fight together against foreign rule. The lessons of 1857, especially the need for wider organisation and a shared programme, shaped the national movement that grew in the late nineteenth century."),
]


def long_pages():
    pages, current = [], "<h1>The Revolt of 1857: Causes, Course and Consequences</h1>"
    for index, (title, text) in enumerate(LONG_SECTIONS):
        current += f"<h2>{title}</h2><p>{text}</p>"
        if index % 2 == 1:
            pages.append(current)
            current = ""
    if current:
        pages.append(current)
    return pages


SAMPLES["history-revolt-1857-long"] = long_pages()

SAMPLES["hinglish-cell-notes"] = [
    """<h1>कोशिका (Cell) – Class 9 Notes</h1>
<h2>कोशिका क्या है?</h2>
<p>कोशिका जीवन की मूल इकाई (basic unit of life) है। Robert Hooke ने 1665 में cork में cells देखे। सभी जीव एक या अनेक कोशिकाओं से बने होते हैं।
Unicellular जीव जैसे Amoeba एक ही cell से बने होते हैं, जबकि मनुष्य multicellular है।</p>
<h2>Plasma membrane (कोशिका झिल्ली)</h2>
<p>यह selectively permeable होती है — कुछ पदार्थों को अंदर-बाहर जाने देती है, कुछ को नहीं। Diffusion और osmosis इसी के through होते हैं।
Osmosis में पानी कम concentration वाले solution से ज़्यादा concentration वाले solution की ओर जाता है।</p>
<h2>Cell wall (कोशिका भित्ति)</h2>
<p>Plant cells में membrane के बाहर cellulose की बनी cell wall होती है जो मज़बूती देती है। Animal cells में cell wall नहीं होती।</p>""",
    """<h2>Nucleus (केंद्रक)</h2>
<p>Nucleus में chromosomes होते हैं जिनमें DNA होता है। DNA में genes होते हैं जो characteristics को parents से offspring तक ले जाते हैं।
Bacteria जैसे prokaryotes में proper nucleus नहीं होता; उनका genetic material nucleoid region में होता है।</p>
<h2>Mitochondria (माइटोकॉन्ड्रिया)</h2>
<p>Mitochondria को cell का powerhouse कहते हैं क्योंकि यहाँ respiration से ATP बनता है। इनका अपना DNA और ribosomes होते हैं।</p>
<h2>Plastids और Vacuoles</h2>
<p>Chloroplast में chlorophyll होता है और photosynthesis होता है — ये सिर्फ़ plant cells में होते हैं। Plant cells में बड़ी central vacuole होती है
जो cell sap रखती है और turgidity देती है; animal cells में vacuoles छोटी होती हैं।</p>
<h2>Lysosomes</h2>
<p>Lysosomes में digestive enzymes होते हैं। Cell damage होने पर ये फटकर पूरी cell को digest कर सकते हैं, इसलिए इन्हें suicide bags कहते हैं।</p>""",
]

QBANK = [
    ("Which enzyme in saliva starts the digestion of starch?", ["Pepsin", "Salivary amylase", "Trypsin", "Lipase"], "B"),
    ("Where does most digestion and absorption of food happen?", ["Stomach", "Large intestine", "Small intestine", "Oesophagus"], "C"),
    ("What is the role of hydrochloric acid in the stomach?", ["Digests fats", "Makes the medium acidic and kills germs", "Absorbs water", "Produces bile"], "B"),
    ("Bile is produced by the", ["Pancreas", "Gall bladder", "Liver", "Stomach"], "C"),
    ("Bile helps in the digestion of fats by", ["Breaking fats into fatty acids", "Emulsifying fats into small droplets", "Absorbing fats", "Converting fats to glucose"], "B"),
    ("Finger-like projections that increase the absorbing surface of the small intestine are", ["Alveoli", "Villi", "Nephrons", "Cilia"], "B"),
    ("Trypsin, which digests proteins, is secreted by the", ["Liver", "Salivary glands", "Pancreas", "Large intestine"], "C"),
    ("The wave-like muscle movement that pushes food along the gut is called", ["Peristalsis", "Osmosis", "Emulsification", "Diffusion"], "A"),
    ("The large intestine mainly absorbs", ["Glucose", "Amino acids", "Water", "Fatty acids"], "C"),
    ("Pepsin works best in", ["Alkaline medium", "Neutral medium", "Acidic medium", "Any medium"], "C"),
]


def qbank_pages():
    intro = """<h1>Human Digestive System – Practice Question Bank (NEET)</h1>
<h2>Key notes</h2><p>Food is broken into small soluble molecules that can be absorbed. Digestion starts in the mouth, where salivary amylase acts on starch.
In the stomach, HCl creates an acidic medium in which pepsin digests proteins; mucus protects the stomach lining. The liver makes bile, stored in the
gall bladder, which emulsifies fats. Pancreatic juice contains trypsin (proteins), lipase (fats) and amylase (starch). The small intestine completes
digestion and absorbs nutrients through villi. The large intestine absorbs water, and undigested waste is removed through the anus.</p>"""
    qs = "<h2>Multiple choice questions</h2>" + "".join(
        f"<p><b>Q{i + 1}.</b> {q}<br>(A) {c[0]} &nbsp; (B) {c[1]} &nbsp; (C) {c[2]} &nbsp; (D) {c[3]}</p>" for i, (q, c, _) in enumerate(QBANK)
    )
    key = "<h2>Answer key</h2><p>" + " &nbsp; ".join(f"{i + 1}-{a}" for i, (_, _, a) in enumerate(QBANK)) + "</p>"
    return [intro + qs[: len(qs) // 2 + 200], qs[len(qs) // 2 + 200 :] + key]


SAMPLES["qbank-human-digestion"] = qbank_pages()

SAMPLES["coaching-module-with-ads"] = [
    """<div class="ad"><h1>SUPER ACHIEVERS ACADEMY</h1><p>JEE | NEET | FOUNDATION</p><p>Admissions open for 2027 batch!<br>Call 98XXXXXX10 · Free demo class · Scholarship test every Sunday</p></div>
<h2 style="margin-top:40px">Index</h2><table><tr><td>1. Units and Measurement</td><td>2</td></tr><tr><td>2. Dimensional Analysis</td><td>3</td></tr><tr><td>3. Practice Sheet</td><td>3</td></tr></table>""",
    """<h1>1. Units and Measurement</h1><div class="two">
<p>A physical quantity is expressed as a number times a unit. The SI system has seven base quantities: length (metre), mass (kilogram), time (second),
electric current (ampere), temperature (kelvin), amount of substance (mole) and luminous intensity (candela). All other units are derived from these.</p>
<p>Significant figures show the precision of a measurement. In 0.00450 there are three significant figures; leading zeros are not significant but trailing
zeros after a decimal point are. When multiplying or dividing, keep as many significant figures as the least precise value.</p>
<p>Errors: systematic errors push readings in one direction (for example a zero error in a screw gauge) and can be corrected; random errors vary
unpredictably and are reduced by taking the mean of many readings. Percentage error = (absolute error / measured value) × 100.</p></div>""",
    """<h1>2. Dimensional Analysis</h1>
<p>The dimensions of a quantity show how it depends on mass [M], length [L] and time [T]. Velocity is [L T⁻¹], acceleration [L T⁻²], force [M L T⁻²]
and energy [M L² T⁻²]. A correct equation must be dimensionally consistent: every term must have the same dimensions (principle of homogeneity).</p>
<p>Uses: checking equations, converting units between systems, and deriving relations. For a simple pendulum, assuming T depends on length l, mass m and g
gives T ∝ √(l/g), so the period does not depend on the mass. Limitations: dimensional analysis cannot find pure-number constants like 2π and cannot handle
sums of terms or trigonometric and exponential functions.</p>
<div class="ad" style="margin-top:30px">Join our Crash Course! 50% off for toppers · Download the SUPER ACHIEVERS app · Call 98XXXXXX10</div>""",
]

HANDWRITTEN = [
    """<h2>Breathing – Human Respiratory System</h2>
<p>Air path: nostrils → nasal cavity → pharynx → larynx → trachea → bronchi → bronchioles → alveoli.<br>
Trachea has C-shaped rings of cartilage so it doesn't collapse.</p>
<p><u>Inspiration (breathing in)</u>: diaphragm contracts and flattens, external intercostal muscles contract, ribs move up and out
→ chest volume increases → pressure in lungs falls below air pressure → air rushes in.</p>
<p><u>Expiration</u>: diaphragm relaxes (dome shape), ribs move down and in → volume decreases → pressure rises → air pushed out.
Normal expiration is passive.</p>""",
    """<h2>Exchange of gases</h2>
<p>Happens in alveoli by diffusion. O2 goes from alveoli (high pO2) to blood (low pO2); CO2 goes from blood to alveoli.
Alveoli are many, thin-walled (one cell thick), moist and surrounded by capillaries → huge surface area for diffusion.</p>
<p>Transport: about 97% O2 is carried by haemoglobin as oxyhaemoglobin. CO2 is carried mostly as bicarbonate (about 70%),
some by haemoglobin as carbaminohaemoglobin (20-25%) and a little dissolved in plasma.</p>
<p>Remember: breathing ≠ respiration. Breathing is moving air; respiration is breaking food to release energy in cells.</p>""",
]

HANDWRITTEN_CSS = """
body{background:#fdfbf3;font-family:'Comic Relief',cursive;font-size:21px;line-height:34px;color:#1b2a6b}
.sheet{width:1240px;height:1754px;padding:90px 80px 60px 120px;box-sizing:border-box;
background-image:repeating-linear-gradient(#fdfbf3 0 33px,#a9c4e8 33px 34px);transform:rotate(-0.6deg)}
h2{font-size:30px;margin:0 0 18px;color:#0d1a55} p{margin:0 0 20px}
"""


def render(browser, name, pages):
    page = browser.new_page()
    page.set_content(pages_html(pages), wait_until="load")
    page.pdf(path=str(OUT / f"{name}.pdf"), format="A4", print_background=True)
    page.close()


def render_handwritten(browser, name, pages):
    images = []
    for html in pages:
        page = browser.new_page(viewport={"width": 1240, "height": 1754})
        page.set_content(f"<html><head><meta charset='utf-8'><style>{HANDWRITTEN_CSS}</style></head><body style='margin:0'><div class='sheet'>{html}</div></body></html>")
        png = page.screenshot(full_page=False)
        page.close()
        images.append(Image.open(io.BytesIO(png)).convert("RGB"))
    images[0].save(OUT / f"{name}.pdf", save_all=True, append_images=images[1:], resolution=150)


if __name__ == "__main__":
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        for name, pages in SAMPLES.items():
            render(browser, name, pages)
        render_handwritten(browser, "handwritten-respiration-scan", HANDWRITTEN)
        browser.close()
    print("fixtures written to", OUT)
