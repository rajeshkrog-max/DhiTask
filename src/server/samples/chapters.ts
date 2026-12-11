/**
 * Ready-made chapters a new student can try Dhi on before uploading anything
 * (docs/PRODUCT_FLOW.md, "the 7-day trial"). Written for DHIRISE in our own
 * words, aligned to the CBSE syllabus. Not copied from any textbook.
 *
 * Each chapter has notes pages (what the source viewer shows and what Dhi
 * cites), micro-topics with a summary, key terms and common mix-ups, and
 * four exam-style questions per micro-topic. A wrong option may carry a
 * note: the misunderstanding that choice reveals ("Common mix-up" in the UI).
 *
 * Every answer here was checked by hand. Add a chapter by appending to
 * SAMPLE_CHAPTERS; ids must never change once shipped (students' copies
 * point at them through `courses.sample_id`).
 */

export type SampleOption = string | [option: string, note: string];

export type SampleQuestion = {
  prompt: string;
  answer: string;
  wrong: [SampleOption, SampleOption, SampleOption];
  explanation: string;
  page: number;
};

export type SampleTopic = {
  title: string;
  summary: string;
  terms: string[];
  misconceptions: string[];
  pages: [number, number];
  questions: SampleQuestion[];
};

export type SampleChapter = {
  id: string;
  subject: string;
  title: string;
  classLevel: string;
  blurb: string;
  pages: string[];
  topics: SampleTopic[];
};

const physics: SampleChapter = {
  id: "sample-physics-laws-of-motion",
  subject: "Physics",
  title: "Force and Laws of Motion",
  classLevel: "Class 9",
  blurb: "Why a bus jerks you forward, how rockets fly, and Newton's three laws.",
  pages: [
    [
      "Force and Laws of Motion",
      "",
      "Balanced and unbalanced forces",
      "A force is a push or a pull. It can start a body moving, stop it, change its speed, change its direction or change its shape.",
      "When two equal forces act on a box from opposite sides, they cancel each other. These are balanced forces, and the box does not move. If one side pushes harder, the forces become unbalanced and the box moves in the direction of the bigger force.",
      "A book lying on a table is also acted on by balanced forces: its weight pulls it down and the table pushes it up just as hard.",
      "A cyclist who stops pedalling slows down because friction acts against the motion. Friction is an unbalanced force here. Objects do not stop on their own; something always stops them.",
      "",
      "Inertia and the first law of motion",
      "Newton's first law: a body stays at rest, or keeps moving in a straight line at the same speed, unless an unbalanced external force acts on it.",
      "This tendency of a body to resist a change in its state of rest or motion is called inertia. When a bus brakes suddenly, passengers lean forward because their bodies tend to keep moving. When a bus starts suddenly, they fall backwards because their bodies tend to stay at rest.",
      "Mass is the measure of inertia. A loaded truck is much harder to start or stop than a bicycle because it has much more mass.",
    ].join("\n"),
    [
      "Momentum",
      "Momentum (p) of a body is its mass multiplied by its velocity: p = m × v. It has both size and direction, in the direction of the velocity. Its SI unit is kg m/s.",
      "A slow, heavy truck and a fast, light bullet can both have large momentum.",
      "",
      "Second law of motion",
      "Newton's second law: the rate of change of momentum of a body is proportional to the unbalanced force on it, and happens in the direction of the force.",
      "For a body of fixed mass this becomes F = m × a, where a is the acceleration. One newton (1 N) is the force that gives a 1 kg mass an acceleration of 1 m/s².",
      "Worked example: a 2 kg ball is given an acceleration of 3 m/s². Force = 2 × 3 = 6 N.",
      "The same change in momentum can come from a large force for a short time or a small force for a longer time. A fielder pulls the hands back while catching a fast ball. This makes the catch last longer, so the force on the hands is smaller and it hurts less. High jumpers land on soft mattresses for the same reason.",
    ].join("\n"),
    [
      "Third law of motion",
      "Newton's third law: to every action there is an equal and opposite reaction. The two forces act on two different bodies, so they never cancel each other.",
      "A swimmer pushes water backwards and the water pushes the swimmer forwards. When a horse pulls a cart, the cart pulls back on the horse with an equal force; the horse moves forward because the ground pushes it forward harder than the cart pulls back.",
      "A rocket pushes hot gases backwards and the gases push the rocket forwards.",
      "",
      "Conservation of momentum",
      "If no external unbalanced force acts on a group of bodies, their total momentum stays the same.",
      "A gun and bullet are at rest before firing, so their total momentum is zero. After firing, the bullet moves forward and the gun moves backward (recoils). Their momenta are equal and opposite, so the total is still zero.",
      "The gun recoils slowly because its mass is much larger than the bullet's. Example: a 50 kg girl jumps forward at 2 m/s from a 100 kg boat at rest. Her momentum is 100 kg m/s, so the boat moves back with 100 kg m/s: its speed is 100 ÷ 100 = 1 m/s.",
    ].join("\n"),
  ],
  topics: [
    {
      title: "Balanced and unbalanced forces",
      summary:
        "A force is a push or pull. Equal and opposite forces are balanced: they cancel and the motion does not change. Unbalanced forces change speed or direction. Moving things slow down only because a force such as friction acts on them.",
      terms: ["force", "balanced forces", "unbalanced force", "friction"],
      misconceptions: ["Moving objects stop on their own without any force.", "A body at rest has no forces acting on it."],
      pages: [1, 1],
      questions: [
        {
          prompt: "Two children push a box from opposite sides with equal forces. What happens to the box?",
          answer: "It stays where it is",
          wrong: [["It moves towards the child who looks weaker", "Equal forces cancel; how strong someone looks doesn't matter."], "It speeds up slowly", "It moves upwards"],
          explanation: "Correct: equal and opposite forces are balanced, so they cancel and the box does not move.",
          page: 1,
        },
        {
          prompt: "A book lies still on a table. Which statement about the forces on it is right?",
          answer: "Its weight is balanced by the table pushing up",
          wrong: [["No force acts on a book at rest", "Gravity still pulls it; the table's push balances it."], ["The forces are unbalanced because gravity pulls it down", "If they were unbalanced, the book would move."], "Only air pressure acts on it"],
          explanation: "Correct: the weight pulls down and the table pushes up equally, so the forces are balanced and the book stays still.",
          page: 1,
        },
        {
          prompt: "A cyclist stops pedalling on a flat road. Why does the cycle slow down?",
          answer: "Friction acts against the motion",
          wrong: [["Moving objects naturally stop on their own", "Nothing stops on its own; a force like friction stops it."], ["The pedalling force inside the cycle runs out", "A force is not stored in the cycle; it only acts while you pedal."], "Gravity pulls it backwards"],
          explanation: "Correct: friction is an unbalanced force against the motion, so the cycle slows down.",
          page: 1,
        },
        {
          prompt: "Which of these can an unbalanced force do to a moving ball?",
          answer: "Change its speed or its direction",
          wrong: [["Only speed it up, never slow it down", "Friction is an unbalanced force that slows things down."], "Nothing, once the ball is already moving", ["Only change its direction, never its speed", "It can change speed too, for example when you kick it harder."]],
          explanation: "Correct: an unbalanced force can start, stop, speed up, slow down or turn a moving body.",
          page: 1,
        },
      ],
    },
    {
      title: "Inertia and Newton's first law",
      summary:
        "A body keeps resting, or moving straight at the same speed, until an unbalanced force acts on it. This resistance to change is inertia. More mass means more inertia: a loaded truck is harder to start or stop than a bicycle.",
      terms: ["inertia", "first law of motion", "mass"],
      misconceptions: ["A force is needed to keep a body moving at constant speed.", "Inertia depends on speed rather than mass."],
      pages: [1, 1],
      questions: [
        {
          prompt: "When a bus brakes suddenly, the passengers lean forward. Why?",
          answer: "Their bodies tend to keep moving forward",
          wrong: [["The bus pushes them forward", "The bus slows down; nothing pushes the people forward."], "The brakes create a forward force on the passengers", "Air inside the bus rushes forward"],
          explanation: "Correct: by inertia of motion, the passengers' bodies keep moving while the bus stops, so they lean forward.",
          page: 1,
        },
        {
          prompt: "Which of these has the most inertia?",
          answer: "A loaded truck",
          wrong: ["A bicycle", "A cricket ball", ["A fast-moving football", "Inertia depends on mass, not on speed."]],
          explanation: "Correct: inertia is measured by mass, and the loaded truck has by far the most mass.",
          page: 1,
        },
        {
          prompt: "The mass of a body is a measure of its:",
          answer: "Inertia",
          wrong: ["Speed", "Volume", "Temperature"],
          explanation: "Correct: mass tells you how strongly a body resists a change in its motion, that is, its inertia.",
          page: 1,
        },
        {
          prompt: "By the first law, a body keeps its state of rest or uniform motion unless:",
          answer: "An unbalanced external force acts on it",
          wrong: [["It runs out of energy", "A body moving at constant speed does not need energy to keep moving."], ["Any force acts on it, even balanced ones", "Balanced forces cancel, so they do not change the motion."], "Some time passes"],
          explanation: "Correct: only an unbalanced external force changes a body's state of rest or uniform motion.",
          page: 1,
        },
      ],
    },
    {
      title: "Momentum and Newton's second law",
      summary:
        "Momentum p = m × v, measured in kg m/s, in the direction of motion. The second law says force equals the rate of change of momentum; for fixed mass F = m × a. Stretching the time of an impact (pulling hands back while catching) lowers the force.",
      terms: ["momentum", "second law of motion", "F = ma", "newton"],
      misconceptions: ["Momentum is mass × acceleration.", "A bigger force is always needed to stop something, however long you take."],
      pages: [2, 2],
      questions: [
        {
          prompt: "Momentum is calculated as:",
          answer: "mass × velocity",
          wrong: [["mass × acceleration", "That is force (F = m × a), not momentum."], "velocity ÷ mass", "mass ÷ time"],
          explanation: "Correct: p = m × v, so a body's momentum is its mass multiplied by its velocity.",
          page: 2,
        },
        {
          prompt: "What is the SI unit of momentum?",
          answer: "kg m/s",
          wrong: [["N", "The newton is the unit of force."], ["kg m/s²", "That is the unit of force (1 N = 1 kg m/s²)."], "J"],
          explanation: "Correct: momentum is mass (kg) × velocity (m/s), so its unit is kg m/s.",
          page: 2,
        },
        {
          prompt: "A 2 kg ball is given an acceleration of 3 m/s². What net force acts on it?",
          answer: "6 N",
          wrong: [["1.5 N", "This divides instead of multiplying: F = m × a."], "5 N", ["0.67 N", "This is a ÷ m; force is m × a."]],
          explanation: "Correct: F = m × a = 2 × 3 = 6 N.",
          page: 2,
        },
        {
          prompt: "Why does a fielder pull the hands back while catching a fast cricket ball?",
          answer: "To make the catch last longer, so the force on the hands is smaller",
          wrong: [["To increase the ball's momentum", "The ball's momentum has to fall to zero either way."], "To stop the ball in a shorter time", "To reduce the mass of the ball"],
          explanation: "Correct: the same change in momentum over a longer time needs a smaller force, so it hurts less.",
          page: 2,
        },
      ],
    },
    {
      title: "Newton's third law",
      summary:
        "Every action has an equal and opposite reaction. The two forces act on different bodies, so they never cancel. Swimmers, rockets and walking all work by pushing something backwards and being pushed forwards.",
      terms: ["third law of motion", "action", "reaction"],
      misconceptions: ["Action and reaction cancel each other out.", "The bigger body pushes harder."],
      pages: [3, 3],
      questions: [
        {
          prompt: "Which statement about action and reaction forces is correct?",
          answer: "They are equal, opposite and act on different bodies",
          wrong: [["They act on the same body and cancel out", "They act on different bodies, so they never cancel."], ["The heavier body always pushes harder", "The two forces are always equal in size."], "The reaction comes a little after the action"],
          explanation: "Correct: action and reaction are equal and opposite, act at the same moment and act on two different bodies.",
          page: 3,
        },
        {
          prompt: "A swimmer pushes water backwards. What pushes her forwards?",
          answer: "The water pushing back on her",
          wrong: ["Her own weight", "Air pressure on her back", ["Energy her arms create from nothing", "Movement needs a force from outside the body: the water's reaction."]],
          explanation: "Correct: she pushes the water back (action) and the water pushes her forward (reaction).",
          page: 3,
        },
        {
          prompt: "A horse pulls a cart. By the third law, the cart pulls on the horse:",
          answer: "Backwards with an equal force",
          wrong: [["Backwards with a smaller force", "Action and reaction are always equal in size."], "Forwards with an equal force", "Not at all"],
          explanation: "Correct: the cart pulls the horse back just as hard; the horse moves because the ground pushes it forward harder.",
          page: 3,
        },
        {
          prompt: "How does a rocket move upwards?",
          answer: "It pushes hot gases down and the gases push it up",
          wrong: [["The air below pushes it up", "Rockets work even in space, where there is no air."], "Gravity is switched off around it", "It becomes lighter than air"],
          explanation: "Correct: the rocket pushes gases backwards (action) and the gases push the rocket forwards (reaction).",
          page: 3,
        },
      ],
    },
    {
      title: "Conservation of momentum",
      summary:
        "With no outside unbalanced force, the total momentum of a group of bodies stays the same. A gun and bullet start at zero total momentum, so after firing they move apart with equal and opposite momenta; the heavy gun recoils slowly.",
      terms: ["conservation of momentum", "recoil"],
      misconceptions: ["Total momentum after firing equals the bullet's momentum.", "The gun recoils as fast as the bullet."],
      pages: [3, 3],
      questions: [
        {
          prompt: "The total momentum of a group of bodies stays constant when:",
          answer: "No external unbalanced force acts on them",
          wrong: ["The bodies move very fast", "Only one of them is moving", ["Friction is large", "Friction is an outside force that changes momentum."]],
          explanation: "Correct: momentum is conserved as long as no external unbalanced force acts on the system.",
          page: 3,
        },
        {
          prompt: "A gun and its bullet are at rest. What is their total momentum just after firing?",
          answer: "Zero",
          wrong: [["Equal to the bullet's momentum", "The gun's backward momentum cancels the bullet's forward momentum."], "Twice the bullet's momentum", "Equal to the gun's mass"],
          explanation: "Correct: it was zero before firing and momentum is conserved, so it is still zero.",
          page: 3,
        },
        {
          prompt: "Why does a gun recoil much more slowly than the bullet moves?",
          answer: "The gun is much heavier, so it needs less speed for the same momentum",
          wrong: [["The gun has no momentum", "It has momentum equal and opposite to the bullet's."], "The shooter holds it tightly", ["The bullet has more momentum than the gun", "Their momenta are equal in size."]],
          explanation: "Correct: equal momenta and a much bigger mass mean a much smaller recoil speed.",
          page: 3,
        },
        {
          prompt: "A 50 kg girl jumps forward at 2 m/s from a 100 kg boat at rest. How fast does the boat move back?",
          answer: "1 m/s",
          wrong: [["2 m/s", "The boat is twice as heavy, so it moves at half her speed."], "0.5 m/s", "4 m/s"],
          explanation: "Correct: her momentum is 50 × 2 = 100 kg m/s, so the boat's is 100 kg m/s and its speed is 100 ÷ 100 = 1 m/s.",
          page: 3,
        },
      ],
    },
  ],
};

const chemistry: SampleChapter = {
  id: "sample-chemistry-reactions",
  subject: "Chemistry",
  title: "Chemical Reactions and Equations",
  classLevel: "Class 10",
  blurb: "How to spot a reaction, balance equations, and why chips packets have nitrogen.",
  pages: [
    [
      "Chemical Reactions and Equations",
      "",
      "Chemical reactions and how we write them",
      "In a chemical reaction, new substances with new properties are formed. Signs that a reaction has happened: a change in colour, a gas being given off, a change in temperature, a precipitate forming, or a change of state.",
      "Melting ice or dissolving sugar is not a chemical reaction; no new substance forms.",
      "Example: magnesium ribbon burns with a dazzling white flame and turns into a white powder, magnesium oxide: 2Mg + O₂ → 2MgO.",
      "In a chemical equation, the reactants are written on the left of the arrow and the products on the right. Conditions such as heat or sunlight are written above or below the arrow.",
      "State symbols show the physical state: (s) solid, (l) liquid, (g) gas, (aq) dissolved in water.",
      "",
      "Balancing chemical equations",
      "Mass can neither be created nor destroyed in a chemical reaction (law of conservation of mass). So a balanced equation has the same number of atoms of each element on both sides.",
      "To balance, change only the numbers in front of formulas (coefficients). Never change the small numbers inside a formula (subscripts); that would make a different substance.",
      "Example: H₂ + O₂ → H₂O is unbalanced. Balanced: 2H₂ + O₂ → 2H₂O.",
      "Example: Fe + H₂O → Fe₃O₄ + H₂ is balanced as 3Fe + 4H₂O → Fe₃O₄ + 4H₂.",
    ].join("\n"),
    [
      "Combination reactions",
      "Two or more substances join to form one product. Quicklime reacts with water to form slaked lime: CaO + H₂O → Ca(OH)₂. This releases a lot of heat, so it is exothermic.",
      "",
      "Decomposition reactions",
      "One substance breaks into two or more simpler substances.",
      "By heat (thermal decomposition): 2FeSO₄ → Fe₂O₃ + SO₂ + SO₃. Green ferrous sulphate crystals turn brownish and give off gases with a burning smell.",
      "By light: 2AgCl → 2Ag + Cl₂. White silver chloride turns grey in sunlight. This was used in black-and-white photography.",
      "By electricity: electrolysis of water gives hydrogen and oxygen. The volume of hydrogen is twice the volume of oxygen (2 : 1).",
      "Decomposition reactions need energy (heat, light or electricity), so they are endothermic.",
    ].join("\n"),
    [
      "Displacement reactions",
      "A more reactive metal pushes out a less reactive metal from its salt solution. An iron nail in blue copper sulphate solution: Fe + CuSO₄ → FeSO₄ + Cu. The nail gets a brown coating of copper and the solution turns pale green.",
      "",
      "Double displacement reactions",
      "Two compounds exchange their ions: Na₂SO₄ + BaCl₂ → BaSO₄ + 2NaCl. The white solid barium sulphate does not dissolve and settles down. An insoluble solid formed in a reaction is called a precipitate.",
      "",
      "Oxidation and reduction",
      "Oxidation: gain of oxygen or loss of hydrogen. Reduction: loss of oxygen or gain of hydrogen.",
      "In CuO + H₂ → Cu + H₂O, copper oxide loses oxygen (it is reduced) and hydrogen gains oxygen (it is oxidised). When both happen together the reaction is a redox reaction.",
      "",
      "Oxidation in daily life",
      "Corrosion: iron rusts when it is exposed to both air (oxygen) and moisture. Painting, oiling and galvanising protect it.",
      "Rancidity: oils and fats in food get oxidised and taste and smell bad. Antioxidants, airtight containers and filling chips packets with nitrogen slow it down.",
    ].join("\n"),
  ],
  topics: [
    {
      title: "Chemical reactions and equations",
      summary:
        "A chemical reaction makes new substances; signs are colour change, gas, temperature change or a precipitate. Melting and dissolving are not reactions. Reactants go on the left of the arrow, products on the right, and state symbols show (s), (l), (g), (aq).",
      terms: ["reactants", "products", "state symbols", "magnesium oxide"],
      misconceptions: ["Melting or dissolving is a chemical reaction.", "Conditions like heat are written as reactants."],
      pages: [1, 1],
      questions: [
        {
          prompt: "Which of these is NOT a sign of a chemical reaction?",
          answer: "Ice melting into water",
          wrong: ["A change in colour", "A gas being given off", "A change in temperature"],
          explanation: "Correct: melting only changes the state; no new substance forms, so it is a physical change.",
          page: 1,
        },
        {
          prompt: "When magnesium ribbon burns in air, it forms:",
          answer: "Magnesium oxide, a white powder",
          wrong: [["Magnesium hydroxide", "That needs water; burning in air joins magnesium with oxygen."], "Magnesium carbonate", "Pure magnesium again"],
          explanation: "Correct: 2Mg + O₂ → 2MgO, a white powder.",
          page: 1,
        },
        {
          prompt: "In a chemical equation, the reactants are written:",
          answer: "On the left of the arrow",
          wrong: [["On the right of the arrow", "The right side holds the products."], ["Above the arrow", "Conditions like heat are written above or below the arrow."], "Below the products"],
          explanation: "Correct: reactants → products, so reactants go on the left.",
          page: 1,
        },
        {
          prompt: "What does the state symbol (aq) mean?",
          answer: "Dissolved in water",
          wrong: ["A gas", "A solid", ["A pure liquid", "A pure liquid is written (l)."]],
          explanation: "Correct: (aq) means aqueous, a solution in water.",
          page: 1,
        },
      ],
    },
    {
      title: "Balancing chemical equations",
      summary:
        "Mass is conserved, so both sides of an equation must have the same number of atoms of each element. Balance by changing coefficients only, never subscripts. 2H₂ + O₂ → 2H₂O and 3Fe + 4H₂O → Fe₃O₄ + 4H₂ are balanced.",
      terms: ["law of conservation of mass", "coefficient", "subscript", "balanced equation"],
      misconceptions: ["You can change subscripts to balance an equation.", "Balancing changes which substances react."],
      pages: [1, 1],
      questions: [
        {
          prompt: "Why must a chemical equation be balanced?",
          answer: "Mass can neither be created nor destroyed",
          wrong: ["To make the equation look neat", ["Because products are always heavier", "Total mass stays the same on both sides."], "So that the reaction happens faster"],
          explanation: "Correct: by the law of conservation of mass, atoms are only rearranged, so each element must count the same on both sides.",
          page: 1,
        },
        {
          prompt: "Which is the balanced form of H₂ + O₂ → H₂O?",
          answer: "2H₂ + O₂ → 2H₂O",
          wrong: [["H₂ + O₂ → H₂O₂", "Changing H₂O to H₂O₂ makes a different substance."], ["H₂ + O → H₂O", "Oxygen gas exists as O₂ molecules."], "2H₂ + 2O₂ → 2H₂O"],
          explanation: "Correct: 4 H and 2 O on each side.",
          page: 1,
        },
        {
          prompt: "Which is the balanced form of Fe + H₂O → Fe₃O₄ + H₂?",
          answer: "3Fe + 4H₂O → Fe₃O₄ + 4H₂",
          wrong: ["3Fe + 3H₂O → Fe₃O₄ + 3H₂", "Fe + 4H₂O → Fe₃O₄ + 4H₂", "3Fe + 4H₂O → Fe₃O₄ + 2H₂"],
          explanation: "Correct: 3 Fe, 8 H and 4 O on each side.",
          page: 1,
        },
        {
          prompt: "While balancing an equation, you must never:",
          answer: "Change the subscripts inside a formula",
          wrong: [["Change the coefficients", "Changing coefficients is exactly how you balance."], "Count the atoms on both sides", "Start with the compound that has the most atoms"],
          explanation: "Correct: changing a subscript changes the substance itself (H₂O is not H₂O₂).",
          page: 1,
        },
      ],
    },
    {
      title: "Combination and decomposition reactions",
      summary:
        "Combination joins substances into one product (CaO + H₂O → Ca(OH)₂, exothermic). Decomposition breaks one substance into simpler ones using heat (FeSO₄), light (AgCl) or electricity (water gives H₂ and O₂ in a 2 : 1 volume ratio).",
      terms: ["combination reaction", "decomposition reaction", "exothermic", "endothermic", "electrolysis"],
      misconceptions: ["Electrolysis of water gives hydrogen and oxygen in a 1 : 2 ratio.", "Decomposition reactions release energy."],
      pages: [2, 2],
      questions: [
        {
          prompt: "CaO + H₂O → Ca(OH)₂ is which type of reaction?",
          answer: "Combination",
          wrong: [["Decomposition", "Decomposition breaks one substance apart; here two join into one."], "Displacement", "Double displacement"],
          explanation: "Correct: two substances combine to form a single product, slaked lime.",
          page: 2,
        },
        {
          prompt: "Heating ferrous sulphate crystals gives Fe₂O₃, SO₂ and SO₃. This is:",
          answer: "Thermal decomposition",
          wrong: ["Combination", "Displacement", ["Decomposition by light", "Here the energy comes from heating."]],
          explanation: "Correct: heat breaks one substance into three simpler ones.",
          page: 2,
        },
        {
          prompt: "Why does white silver chloride turn grey in sunlight?",
          answer: "Light breaks it into silver and chlorine",
          wrong: [["It reacts with oxygen in the air", "It is decomposition by light, not oxidation."], "It absorbs dust", "It melts in the heat"],
          explanation: "Correct: 2AgCl → 2Ag + Cl₂ in sunlight; the grey colour is silver.",
          page: 2,
        },
        {
          prompt: "In the electrolysis of water, the volumes of hydrogen and oxygen are in the ratio:",
          answer: "2 : 1",
          wrong: [["1 : 2", "It is the other way round: hydrogen is double."], "1 : 1", ["8 : 1", "8 : 1 is the ratio by mass (oxygen : hydrogen), not by volume."]],
          explanation: "Correct: water is H₂O, so twice as much hydrogen as oxygen is collected by volume.",
          page: 2,
        },
      ],
    },
    {
      title: "Displacement and double displacement",
      summary:
        "In displacement, a more reactive metal pushes a less reactive one out of its salt (Fe + CuSO₄ → FeSO₄ + Cu: the blue solution turns pale green). In double displacement, two compounds swap ions, often forming an insoluble precipitate such as BaSO₄.",
      terms: ["displacement reaction", "double displacement reaction", "precipitate", "reactivity"],
      misconceptions: ["Copper displaces iron from iron sulphate.", "Any solid formed in a reaction is a catalyst."],
      pages: [3, 3],
      questions: [
        {
          prompt: "An iron nail in copper sulphate solution gets a brown coating and the blue solution turns pale green. Why?",
          answer: "Iron is more reactive and displaces copper",
          wrong: [["Copper is more reactive and displaces iron", "Iron is the more reactive metal here."], ["The nail is rusting", "Rust needs air and moisture; the brown coating is copper."], "The solution is drying up"],
          explanation: "Correct: Fe + CuSO₄ → FeSO₄ + Cu; copper coats the nail and iron sulphate is pale green.",
          page: 3,
        },
        {
          prompt: "Fe + CuSO₄ → FeSO₄ + Cu is which type of reaction?",
          answer: "Displacement",
          wrong: [["Double displacement", "Only one element swaps places, not two compounds."], "Combination", "Decomposition"],
          explanation: "Correct: iron displaces copper from its salt solution.",
          page: 3,
        },
        {
          prompt: "In Na₂SO₄ + BaCl₂ → BaSO₄ + 2NaCl, the white insoluble solid is called a:",
          answer: "Precipitate",
          wrong: ["Catalyst", "Solvent", "Indicator"],
          explanation: "Correct: an insoluble solid formed in a reaction is a precipitate.",
          page: 3,
        },
        {
          prompt: "What happens in a double displacement reaction?",
          answer: "Two compounds exchange ions",
          wrong: [["One element replaces another in a compound", "That is a single displacement reaction."], "One substance breaks into two", "Two elements join to form one compound"],
          explanation: "Correct: the ions of the two compounds swap partners.",
          page: 3,
        },
      ],
    },
    {
      title: "Oxidation, reduction, corrosion and rancidity",
      summary:
        "Oxidation is gain of oxygen or loss of hydrogen; reduction is the reverse. In CuO + H₂ → Cu + H₂O, CuO is reduced and H₂ is oxidised (redox). Rusting needs air and moisture; rancidity is the oxidation of fats, slowed by antioxidants and nitrogen-filled packs.",
      terms: ["oxidation", "reduction", "redox", "corrosion", "rancidity"],
      misconceptions: ["The substance that gains oxygen is reduced.", "Iron rusts with air alone."],
      pages: [3, 3],
      questions: [
        {
          prompt: "In CuO + H₂ → Cu + H₂O, which substance is reduced?",
          answer: "Copper oxide (CuO)",
          wrong: [["Hydrogen (H₂)", "Hydrogen gains oxygen, so it is oxidised."], "Water (H₂O)", "Copper (Cu)"],
          explanation: "Correct: CuO loses oxygen, so it is reduced.",
          page: 3,
        },
        {
          prompt: "Oxidation means:",
          answer: "Gain of oxygen or loss of hydrogen",
          wrong: [["Loss of oxygen", "Loss of oxygen is reduction."], ["Gain of hydrogen", "Gain of hydrogen is reduction."], "Gain of water"],
          explanation: "Correct: oxidation is gaining oxygen or losing hydrogen.",
          page: 3,
        },
        {
          prompt: "What does iron need to rust?",
          answer: "Both air (oxygen) and moisture",
          wrong: [["Only air", "Dry air alone does not rust iron."], ["Only water", "Water with no dissolved oxygen does not rust iron."], "Only sunlight"],
          explanation: "Correct: rusting needs oxygen and water together.",
          page: 3,
        },
        {
          prompt: "Why are chips packets filled with nitrogen?",
          answer: "To stop the oils from getting oxidised",
          wrong: ["To add flavour", ["To kill germs", "Nitrogen is used because it is unreactive, not to kill germs."], "To keep the chips warm"],
          explanation: "Correct: nitrogen keeps oxygen away, which slows rancidity.",
          page: 3,
        },
      ],
    },
  ],
};

const biology: SampleChapter = {
  id: "sample-biology-nutrition",
  subject: "Biology",
  title: "Life Processes: Nutrition",
  classLevel: "Class 10",
  blurb: "How plants make food, how Amoeba eats, and the journey of a roti through you.",
  pages: [
    [
      "Life Processes: Nutrition",
      "",
      "What are life processes?",
      "The processes that together keep a living body maintained and working are called life processes: nutrition, respiration, transportation and excretion.",
      "Living things need food for energy and for materials to grow and repair the body. Taking in food and using it is called nutrition.",
      "",
      "Autotrophic nutrition",
      "Autotrophs make their own food from simple inorganic substances such as carbon dioxide and water. Green plants are autotrophs; they make food by photosynthesis.",
      "Heterotrophs, such as animals and fungi, cannot make their own food and depend on other organisms for it.",
    ].join("\n"),
    [
      "Photosynthesis",
      "Green plants use sunlight to make carbohydrates from carbon dioxide and water:",
      "6CO₂ + 12H₂O → C₆H₁₂O₆ + 6O₂ + 6H₂O (in the presence of sunlight and chlorophyll).",
      "Three events happen: (1) chlorophyll absorbs light energy, (2) light energy is used to split water into hydrogen and oxygen, (3) carbon dioxide is reduced to carbohydrates.",
      "The oxygen given out comes from water, not from carbon dioxide.",
      "Gases enter and leave the leaf through tiny pores called stomata. Guard cells open and close each stoma; the plant closes stomata to save water when it needs less carbon dioxide.",
      "",
      "Heterotrophic nutrition",
      "Saprotrophs such as fungi (bread mould, mushrooms) break down food outside their body and absorb it. Parasites such as Cuscuta (amarbel) and ticks take food from a living host without killing it straight away.",
      "Amoeba takes in food using finger-like projections called pseudopodia, which surround the food and form a food vacuole. Food is digested inside it and absorbed into the cytoplasm. Undigested food is thrown out of the cell.",
    ].join("\n"),
    [
      "Human digestive system",
      "Mouth: teeth chew the food and saliva wets it. Salivary amylase in saliva breaks starch into sugar.",
      "Food is pushed along the gut by rhythmic contractions of the muscles in its walls. This is called peristalsis.",
      "Stomach: gastric glands release hydrochloric acid, pepsin and mucus. The acid makes the medium acidic so pepsin can digest proteins. Mucus protects the stomach lining from the acid.",
      "",
      "Small intestine",
      "Bile from the liver breaks fat into small globules (emulsification) so enzymes can work on it; bile has no enzymes. Pancreatic juice contains trypsin for proteins and lipase for fats. Intestinal juice completes digestion: proteins to amino acids, carbohydrates to glucose, fats to fatty acids and glycerol.",
      "The inner wall has millions of finger-like villi that greatly increase the surface area for absorption. Digested food passes into the blood through them.",
      "Large intestine: absorbs water from the undigested food. The rest leaves the body through the anus.",
    ].join("\n"),
  ],
  topics: [
    {
      title: "Life processes and modes of nutrition",
      summary:
        "Nutrition, respiration, transportation and excretion keep a body working. Food gives energy and materials to grow and repair. Autotrophs (green plants) make their own food from CO₂ and water; heterotrophs (animals, fungi) depend on other organisms.",
      terms: ["life processes", "nutrition", "autotroph", "heterotroph"],
      misconceptions: ["Plants take their food from the soil.", "Fungi make food like plants because they grow in soil."],
      pages: [1, 1],
      questions: [
        {
          prompt: "Which set lists only life processes?",
          answer: "Nutrition, respiration, transportation, excretion",
          wrong: ["Walking, talking, reading, writing", "Eating, sleeping, playing, studying", "Growing hair, nails, teeth, bones"],
          explanation: "Correct: these four processes keep every living body maintained and working.",
          page: 1,
        },
        {
          prompt: "Organisms that make their own food from simple inorganic substances are called:",
          answer: "Autotrophs",
          wrong: [["Heterotrophs", "Heterotrophs depend on other organisms for food."], "Parasites", "Saprotrophs"],
          explanation: "Correct: autotrophs, such as green plants, make food from CO₂ and water.",
          page: 1,
        },
        {
          prompt: "Why are humans called heterotrophs?",
          answer: "They depend on other organisms for food",
          wrong: [["They make food using sunlight", "Only green plants and some bacteria do that."], "They do not need food", "They absorb food through the skin"],
          explanation: "Correct: we cannot make our own food, so we eat plants and animals.",
          page: 1,
        },
        {
          prompt: "Why do living things need nutrition?",
          answer: "For energy and for materials to grow and repair the body",
          wrong: ["Only to feel full", "Only to stay warm", "Only to grow taller"],
          explanation: "Correct: food supplies both energy and the building materials for the body.",
          page: 1,
        },
      ],
    },
    {
      title: "Photosynthesis",
      summary:
        "Plants make carbohydrates from CO₂ and water using sunlight and chlorophyll, releasing oxygen. Three events: light is absorbed, water is split, CO₂ is reduced to carbohydrate. The oxygen comes from water. Stomata, opened and closed by guard cells, let gases in and out.",
      terms: ["photosynthesis", "chlorophyll", "stomata", "guard cells", "carbohydrate"],
      misconceptions: ["The oxygen released comes from carbon dioxide.", "Plants breathe in CO₂ and breathe out O₂ instead of respiring."],
      pages: [2, 2],
      questions: [
        {
          prompt: "What are the raw materials of photosynthesis?",
          answer: "Carbon dioxide and water",
          wrong: [["Oxygen and glucose", "These are the products, not the raw materials."], "Nitrogen and water", "Carbon dioxide and oxygen"],
          explanation: "Correct: plants use CO₂ and water, with light and chlorophyll, to make carbohydrate.",
          page: 2,
        },
        {
          prompt: "The oxygen released in photosynthesis comes from:",
          answer: "Water",
          wrong: [["Carbon dioxide", "A very common mix-up: the oxygen comes from splitting water."], "Glucose", "Chlorophyll"],
          explanation: "Correct: light energy splits water into hydrogen and oxygen, and that oxygen is released.",
          page: 2,
        },
        {
          prompt: "Through which pores do gases enter and leave a leaf?",
          answer: "Stomata",
          wrong: ["Root hairs", ["Chloroplasts", "Chloroplasts are where photosynthesis happens, inside the cells."], "Veins"],
          explanation: "Correct: stomata, opened and closed by guard cells, let CO₂ in and O₂ out.",
          page: 2,
        },
        {
          prompt: "Which of these is NOT an event of photosynthesis?",
          answer: "Breaking down glucose to release energy",
          wrong: ["Chlorophyll absorbing light energy", "Splitting water into hydrogen and oxygen", "Reducing carbon dioxide to carbohydrate"],
          explanation: "Correct: breaking down glucose for energy is respiration, not photosynthesis.",
          page: 2,
        },
      ],
    },
    {
      title: "Heterotrophic nutrition",
      summary:
        "Saprotrophs (fungi) digest food outside the body and absorb it. Parasites (Cuscuta, ticks) feed on a living host. Amoeba surrounds food with pseudopodia to form a food vacuole, digests it, absorbs it into the cytoplasm and throws out the undigested part.",
      terms: ["saprotroph", "parasite", "Amoeba", "pseudopodia", "food vacuole"],
      misconceptions: ["Amoeba has a mouth.", "Parasites kill their host at once."],
      pages: [2, 2],
      questions: [
        {
          prompt: "How do fungi such as bread mould get their food?",
          answer: "They break down food outside their body and absorb it",
          wrong: [["By photosynthesis", "Fungi have no chlorophyll."], "By swallowing whole food", "Only from a living host"],
          explanation: "Correct: they are saprotrophs.",
          page: 2,
        },
        {
          prompt: "Cuscuta (amarbel) and ticks are examples of:",
          answer: "Parasites",
          wrong: ["Autotrophs", ["Saprotrophs", "Saprotrophs feed on dead matter; these feed on living hosts."], "Producers"],
          explanation: "Correct: they take food from a living host.",
          page: 2,
        },
        {
          prompt: "How does Amoeba take in food?",
          answer: "Pseudopodia surround the food and form a food vacuole",
          wrong: [["Through a mouth with teeth", "Amoeba is a single cell; it has no mouth."], "Through stomata", "Through roots"],
          explanation: "Correct: finger-like pseudopodia wrap the food into a food vacuole.",
          page: 2,
        },
        {
          prompt: "What happens to digested food in Amoeba?",
          answer: "It is absorbed into the cytoplasm",
          wrong: ["It is stored in the nucleus", "It is sent to a stomach", "It is thrown out of the cell"],
          explanation: "Correct: digested food goes into the cytoplasm; only undigested food is thrown out.",
          page: 2,
        },
      ],
    },
    {
      title: "Digestion: mouth to stomach",
      summary:
        "Teeth chew food and salivary amylase turns starch into sugar. Peristalsis pushes food along. In the stomach, hydrochloric acid makes the medium acidic so pepsin can digest proteins, and mucus protects the stomach lining.",
      terms: ["salivary amylase", "peristalsis", "pepsin", "hydrochloric acid", "mucus"],
      misconceptions: ["The acid itself digests the food.", "Saliva digests proteins."],
      pages: [3, 3],
      questions: [
        {
          prompt: "Salivary amylase breaks down:",
          answer: "Starch into sugar",
          wrong: [["Proteins into amino acids", "Proteins are digested later, starting in the stomach."], "Fats into fatty acids", "Glucose into starch"],
          explanation: "Correct: amylase in saliva starts carbohydrate digestion.",
          page: 3,
        },
        {
          prompt: "The rhythmic muscle contractions that push food along the gut are called:",
          answer: "Peristalsis",
          wrong: ["Emulsification", "Absorption", "Photosynthesis"],
          explanation: "Correct: peristalsis moves food from the mouth all the way through the gut.",
          page: 3,
        },
        {
          prompt: "What does hydrochloric acid do in the stomach?",
          answer: "Makes the medium acidic so pepsin can work",
          wrong: [["Digests starch", "Starch digestion is done by amylase."], "Absorbs water", "Protects the stomach lining"],
          explanation: "Correct: pepsin digests proteins and needs an acidic medium.",
          page: 3,
        },
        {
          prompt: "What protects the stomach lining from its own acid?",
          answer: "Mucus",
          wrong: [["Bile", "Bile is made by the liver and works in the small intestine."], "Saliva", "Insulin"],
          explanation: "Correct: mucus from the gastric glands lines and protects the stomach wall.",
          page: 3,
        },
      ],
    },
    {
      title: "Small intestine and absorption",
      summary:
        "Bile emulsifies fats (it has no enzymes). Pancreatic juice has trypsin for proteins and lipase for fats; intestinal juice finishes digestion. Villi give a huge surface area to absorb food into the blood. The large intestine absorbs water.",
      terms: ["bile", "emulsification", "trypsin", "lipase", "villi"],
      misconceptions: ["Bile contains enzymes that digest fat.", "The large intestine absorbs most of the food."],
      pages: [3, 3],
      questions: [
        {
          prompt: "How does bile help digestion?",
          answer: "It breaks fat into small globules",
          wrong: [["It digests proteins", "Proteins are digested by pepsin and trypsin."], ["Its enzymes digest starch", "Bile has no enzymes at all."], "It absorbs water"],
          explanation: "Correct: bile emulsifies fat so lipase can work on it faster.",
          page: 3,
        },
        {
          prompt: "What is the job of villi in the small intestine?",
          answer: "They increase the surface area for absorption",
          wrong: ["They make bile", "They chew food", "They store undigested food"],
          explanation: "Correct: millions of finger-like villi give a huge surface to absorb digested food into the blood.",
          page: 3,
        },
        {
          prompt: "Pancreatic juice contains:",
          answer: "Trypsin for proteins and lipase for fats",
          wrong: [["Pepsin only", "Pepsin is made in the stomach."], "Bile salts", "Hydrochloric acid"],
          explanation: "Correct: the pancreas sends trypsin and lipase into the small intestine.",
          page: 3,
        },
        {
          prompt: "What does the large intestine mainly do?",
          answer: "Absorbs water from undigested food",
          wrong: [["Absorbs glucose", "Glucose is absorbed in the small intestine through villi."], "Digests proteins", "Makes bile"],
          explanation: "Correct: the large intestine takes back water before the waste leaves the body.",
          page: 3,
        },
      ],
    },
  ],
};

export const SAMPLE_CHAPTERS: SampleChapter[] = [physics, chemistry, biology];

export function findSample(id: string): SampleChapter | undefined {
  return SAMPLE_CHAPTERS.find((chapter) => chapter.id === id);
}
