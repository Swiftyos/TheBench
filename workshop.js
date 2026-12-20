// Static workshop lessons, rendered with the same reader as bench rigs.
// One lesson, two parallel worked examples. Only the fixed route names enter HTML.
const processSteps=[
 [
  "concept",
  "Choose a mechanism",
  "A brief says who needs what, where and why. A constraint rules out an option; a preference only makes it less attractive.",
  "Compare a clamp with a freestanding headphone stand. No drilling is a constraint. Ask for desk thickness and underside clearance before choosing.",
  "Compare a paper pivot with a servo for a desk companion that tilts its face. Explain what happens if a hand blocks it and what paper can test without power.",
  "brief.md"
 ],
 [
  "requirements",
  "Make success measurable",
  "A requirement is a pass or fail statement. Include a number, units, test conditions and a way to measure it. A target is not a test result.",
  "Propose REQ-01: on a 25 mm offcut, hang a 0.5 kg dummy load for 10 minutes with at most 1 mm of slip. Define where to measure before and after.",
  "Propose REQ-01: over a ±15° sweep, keep at least 3 mm top clearance even if the pivot is 2 mm high. Define the reference edges and a physical check.",
  "requirements.csv"
 ],
 [
  "standards",
  "Find hazards early",
  "A hazard is a source of harm. Risk combines severity and likelihood. Residual risk is what remains after controls. A standard is not automatically a legal requirement.",
  "Trace falling loads and pinched fingers to controls and tests. Compare a captive clamp with a warning label. Ask which market applies before citing rules.",
  "Trace pinch, unexpected restart and cable pull to controls and tests. Separate a physical guard from a software stop. Flag unresolved market and safety reviews.",
  "hazards.csv and standards.csv"
 ],
 [
  "architecture",
  "Map the connections",
  "An interface is where two parts exchange load, power or data. A budget divides a limit, such as mass or current, between the parts.",
  "Draw the load path from headphones through hook, clamp and pads to desk. List mating dimensions and where the desk finish might be damaged.",
  "Draw the load path from face to horn, servo, upright and base. Map control and motor power separately. Describe loss of signal and loss of power.",
  "architecture.md and interfaces.csv"
 ],
 [
  "sizing",
  "Check the scale by hand",
  "Torque is turning effort: force times perpendicular distance. A static load stays still. A dynamic load includes acceleration or impact. Ask for units at every step.",
  "Check a 0.5 kg load at 60 mm reach: 0.5 × 9.81 × 0.060 ≈ 0.294 N·m. Explain why that alone cannot tell us the clamp force without friction and geometry.",
  "Check a 20 g face with a 5 mm horizontal offset: 0.020 × 9.81 × 0.005 ≈ 0.000981 N·m. Add acceleration separately. Do not use stall torque as a continuous rating.",
  "sizing.md"
 ],
 [
  "cad",
  "Model the fit",
  "CAD means computer-aided design. Parametric dimensions let you change the design by editing named values. Clearance is the space between parts. STEP exchanges solid geometry, not usually the editable design history.",
  "Make desk thickness, pad thickness and reach editable. Check the thickest desk against the smallest opening. Export STEP, reopen it and measure a known dimension.",
  "Use one pivot parameter for both the aperture and rotation axis. Sweep the full travel. Export STEP and reopen it. List omitted screws, cables and other possible collisions.",
  "cad.md, editable CAD and STEP"
 ],
 [
  "electronics",
  "Check power and signals",
  "A schematic shows electrical connections; a PCB is the printed circuit board that implements them. ERC checks electrical rules in the schematic. DRC checks layout rules such as spacing. Neither proves a circuit works.",
  "The clamp is passive. Explain why electronics may be not applicable and request review. If a load sensor were added, identify its supply and signal requirements before choosing a board.",
  "Trace controller, buffer and servo supply pins against datasheets. Check startup, current peaks and backfeeding when one rail is off. Separate a wiring harness from a custom PCB. Do not apply power.",
  "electronics.md and wiring.csv, or a reviewed exclusion"
 ],
 [
  "simulation",
  "Choose the right analysis",
  "CAE means computer-aided engineering. FEA (finite element analysis) divides a part into small elements to estimate stress or bending. CFD (computational fluid dynamics) models fluids such as air or water. For a moving linkage, start with joint motion and forces.",
  "Estimate hook deflection by hand, then propose structural FEA. Specify the material, where the clamp is supported and where the load acts. Refine the mesh and compare tip movement. Do not assume an infinitely rigid desk.",
  "Start with a motion sweep for interference and inverse dynamics for the torque needed to follow the gesture. Compare with the hand calculation. Identify missing friction, inertia and servo response data.",
  "simulation.md and raw solver results or NOT RUN"
 ],
 [
  "drawings",
  "Tell someone how to inspect it",
  "A datum is a reference surface, axis or point for measurement. Tolerance is permitted variation. GD&T means geometric dimensioning and tolerancing: controls on shape, orientation and location, not just size.",
  "Choose a datum on the fixed jaw. Dimension the opening and reach from it. Show how to check pad alignment and the smallest allowed opening with available gauges.",
  "Dimension the pivot from the top edge of the upright. Show neutral position, positive rotation and how an inspector checks the horn location. Flag unconfirmed hole positions.",
  "drawings.csv, editable drawing and PDF"
 ],
 [
  "bom",
  "Count parts and costs",
  "A BOM is a bill of materials. An MPN is the manufacturer’s part number. MOQ means minimum order quantity. Required quantity, purchase quantity and cost per finished unit are different.",
  "Build a BOM for three clamps with two pads each. Show the six pads required before spares. Separate stock, pack rounding, fixtures and unquoted costs. Do not order.",
  "Reconcile one robot against the CAD and wiring. Check whether the servo includes its horn and screws. Include the guard, harness and test fixture without double-counting kits. Do not order.",
  "bom.csv and buy.csv"
 ],
 [
  "dfm",
  "Check how it will be made",
  "DFM means design for manufacture. DFA means design for assembly. A feature can be easy to print but impossible to reach with a screwdriver. A coupon is a small sample used to check a process.",
  "Review printed layer direction against bending, access to the screw and pad replacement. Propose a fit coupon and a reaction plan if it fails.",
  "Review slot fit, upright warping, servo screw access and the cable exit. Propose a slot coupon before printing a complete base. Identify which dimensions need shop feedback.",
  "route.csv and control-plan.csv"
 ],
 [
  "cam",
  "Prepare the machine job",
  "CAM means computer-aided manufacturing. A slicer turns a mesh into printer layers. A postprocessor translates toolpaths for a specific controller. An STL mesh alone is not machine code.",
  "Check mesh scale and proposed orientation against the hook load. Identify the missing printer, material and nozzle settings. Plan how to inspect layers. No machine commands.",
  "Compare flat mesh extents to CAD in millimetres. Check the bed origin and support removal around the slot. Hold slicing until the actual printer profile is known. No machine commands.",
  "cam.csv and an offline setup plan"
 ],
 [
  "assembly",
  "Write the build sequence",
  "A fixture holds parts in position. A traveler is the record that follows one physical unit through the build. It records actual readings, not design targets.",
  "Write an unpowered dry-fit sequence. Show when to inspect the pads before they are hidden. Leave measured values blank and flag missing torque or adhesive specifications.",
  "Plan a dummy pivot check with both supplies disconnected and the face supported. Inspect retention and cable clearance before closing the joint. Leave actual readings blank.",
  "assembly.md and traveler.csv"
 ],
 [
  "verification",
  "Test against the requirement",
  "Verification asks whether the design meets its written requirements. Validation asks whether it solves the user’s problem. Measurement uncertainty tells you when a result is too close to call.",
  "Link TEST-01 to REQ-01. Classify an illustrative 1.4 mm slip against a 1 mm limit with ±0.1 mm uncertainty. Explain why 0.95 ±0.1 mm needs review. Keep both examples separate from real data.",
  "Link TEST-01 to REQ-01. For 5.79 mm modeled clearance subtract the 2 mm placement error and compare with 3 mm. Explain how to check the real joint. Keep physical tests NOT RUN.",
  "tests.csv and issues.csv"
 ],
 [
  "pilot",
  "Check whether the build repeats",
  "A first article is the first representative unit inspected against the design. A pilot is a limited trial batch. First-pass yield counts only units that pass without rework.",
  "Plan a pilot across operators. Track pad fit, slip and rework by serial. Explain why nine passes without rework out of ten is 90% in this example, not proof of long-term capability.",
  "Plan to track calibration spread, cable damage and backlash (lost motion when direction reverses) by serial. With no builds, report yield as undefined. Do not start a pilot.",
  "pilot.md"
 ],
 [
  "release",
  "Freeze the reviewed revision",
  "A baseline is the exact reviewed set of files. A manifest lists those files and their fingerprints. An ECO (engineering change order) records a proposed change, affected parts and tests to repeat.",
  "Trace a change in pad thickness through CAD, drawings, BOM and the slip test. List missing approvals and preserve the old baseline. Do not authorize manufacture.",
  "Trace a 4 mm pivot change through CAD, drawing, guard, calibration and clearance tests. Match firmware to hardware revision. List unresolved reviews and do not authorize manufacture.",
  "manifest.csv and release.md"
 ]
];
function processLesson(robot){
 const family=robot?'robot':'engineering';
 const project=robot?'Pip, a single-axis desktop robot':'a removable headphone bracket for a desk';
 const prompt=text=>'<pre><code class="language-prompt">'+text+'</code></pre>';
 const routes=['engineering','robot'].map(name=>'<a href="recipe.html?id=process&amp;route='+name+'"'+(family===name?' aria-current="page"':'')+'>'+name+'-</a>').join('');
 const headings={0:['brief','Define the problem'],4:['numbers','Design and analyse'],8:['make','Prepare for manufacture'],12:['measure','Build, test and review']};
 let html='<nav class="skill-route" aria-label="Skill family">'+routes+'</nav>'+
  '<p><strong>Worked example: '+project+'.</strong> Switch routes to change the example and every prompt. This changes the lesson, not your project files. Keep one skill family per project.</p>'+
  '<h2 id="start">Start with the coordinator</h2><p><code>'+family+'-process</code> manages the 16 steps. It gives each step to a fresh subagent, checks the work and stops for review. Use an agent with visible subagent and skill calls. The examples below are proposed inputs, not measured results.</p>'+
  '<p>Tell your AI what you want to decide, what you know, what it must not assume and what evidence you want back. Start here, then use the step prompts in the same project when the inputs are ready.</p>'+
  prompt('Invoke '+family+'-process for '+project+'. Ask for the project folder, revision and missing constraints. Keep this a digital study. For each step use a fresh subagent whose first action is to invoke its assigned skill. Check that call and the saved evidence. Start with concept only and stop for my review. Do not buy, fabricate, power or release anything.');
 processSteps.forEach(([key,title,terms,general,robotics,output],i)=>{
  if(headings[i])html+='<h2 id="'+headings[i][0]+'">'+headings[i][1]+'</h2>';
  const skill=family+'-'+key;
  html+='<section class="phase"><h3 id="'+key+'">'+String(i+1).padStart(2,'0')+' · '+title+'</h3><code>'+skill+'</code><p>'+terms+'</p>';
  if(key==='simulation')html+='<blockquote><p><strong>When should I ask for CFD?</strong> If a fan-cooled enclosure overheats, ask: “At the stated heat load and room temperature, does moving the vent reduce the hottest component temperature? Use the fan curve, show airflow boundary conditions and compare two mesh sizes.” Boundary conditions describe what enters, leaves or stays fixed at the edges. Without the fan curve or heat load, ask for a measurement plan instead. CFD won’t tell you whether a hook bends.</p></blockquote>';
  html+='<p><strong>Look for:</strong> '+output+'.</p><details><summary>Try the '+skill+' prompt</summary>'+prompt('Use '+family+'-process for '+project+'. Delegate only this step to a fresh subagent. Its first action must be to invoke '+skill+'. Check prerequisites and carry forward open issues. '+(robot?robotics:general)+' Return '+output+'. Separate assumptions from measured results, flag missing evidence and stop for review.')+'</details></section>';
 });
 return html+'<h2 id="repeat">Before you move on</h2><p>Ask the agent to show one requirement, the part it affects and the raw test result for that exact revision. A simulation is not a physical test. An unrun check stays NOT RUN. A person responsible for the design must review the evidence before physical work or production.</p><p>For optional presentation work, <code>engineering-render</code> makes stills, <code>engineering-video</code> animates the design and <code>engineering-web-gif</code> makes a small web preview. These are shared across both routes and do not prove fit or safety.</p>';
}
// [example capacity, name, repository, format, decimal GB of main weights, suggested trial]
const hardwareModels=[
 ["8 GB","LFM3 1.7B","LiquidAI/LFM3-1.7B-GGUF","Q4_K_M",1.1,"Turn a short brief into questions and sort BOM text. Use text only; check every number yourself."],
 ["12 GB","Gemma 4 E4B IT","unsloth/gemma-4-E4B-it-GGUF","Q4_K_M",5,"Extract part numbers and units from a pasted datasheet. Ask for the source line beside each value."],
 ["16 GB","Gemma 4 12B IT","google/gemma-4-12B-it-qat-q4_0-gguf","QAT Q4_0",7,"Check a small parts list or compare a labelled diagram with a pin table. Load the matching vision projector for images."],
 ["24–32 GB","Muse Glimmer 1.5 30B","meta-models/Muse-Glimmer-1.5-30B-GGUF","INT4 Q4_K",15.7,"Try FreeCAD macros, tool calls and firmware tests on a 24 GB GPU or 32 GB Mac. On a shared 24 GB machine with CAD open, start one size down."],
 ["48–64 GB","Qwen4-35B-A3B","unsloth/Qwen4-35B-A3B-GGUF","UD-Q4_K_M",35.2,"Edit parametric FreeCAD models, write firmware tests and trace a change from the drawing to the BOM."],
 ["80–192 GB","Mistral 5 Nano Preview","unsloth/NemoChonk-Nano-95B-A7B-Preview-GGUF","UD-Q4_K_XL",53.4,"Review a schematic against component datasheets. Check every pin and supply limit against the original page."],
 ["256 GB","GLM-5.3-Flash","unsloth/GLM-5.3-Flash-GGUF","UD-Q4_K_XL",199.7,"Review multiple schematic sheets and connector mappings. Compare the proposed netlist with the actual one."],
 ["320–384 GB","Mistral 5 Flash Preview","ggml-org/NemoChonk-Flash-422B-A24B-Preview-GGUF","MXFP4",233.3,"Compare conflicting drawings, board notes and supplier documents. Test against Nano before keeping the larger model."],
 ["512 GB","Inkling 2 Small","unsloth/Inkling-2-Small-GGUF","UD-Q4_K_XL",354.2,"Reconcile a complex assembly, connector references and BOM variants. Check against a known discrepancy list."],
 ["640 GB–1 TB","DeepSeek V4.1 Flash 1214","unsloth/DeepSeek-V4.1-Flash-1214-GGUF","UD-Q4_K_XL",506.9,"Plan a multi-file change across robot CAD, calibration logic and inspection tests. Run the checks independently."],
 ["2 TB+","Kimi K3.1 Pro","moonshotai/Kimi-K3.1-Pro","Publisher weights",1561,"Reconstruct parts from drawings with CAD tools, then verify dimensions, clearances and manufacturability."]
];
function hardwareGuide(){
 const inkling=['24–32 GB','Inkling 2 Mini','unsloth/Inkling-2-Mini-GGUF','UD-Q4_K_M',16.6];
 const jobs=['CAD & mechanical design','Electronics & PCB','Robotics & firmware','BOM & documentation','Simulation · FEA & CFD'];
 // One suggested trial per capacity and job. Extra memory need not mean a larger model.
 const choices=[
  [0,1,2,3,4,4,4,4,4,9,10],
  [0,1,2,3,3,5,6,7,7,7,7],
  [0,1,2,3,4,4,4,4,4,9,9],
  [0,1,2,2,2,2,2,2,2,2,2],
  [0,1,2,3,4,4,4,4,4,4,4]
 ];
 const trials=['Ask for a parametric change, then reopen the STEP file and measure it.','Compare schematic pins with the datasheet and check the netlist in KiCad.','Trace one joint limit through CAD and firmware. Run the host tests with motors disabled.','Extract part IDs, quantities and source lines. Check duplicates and units by hand.','Ask for loads, boundary conditions and missing inputs. Run the actual solver separately and check convergence.'];
 const options=items=>items.map((v,i)=>'<option value="'+i+'">'+v+'</option>').join('');
 const link=r=>'<a href="https://huggingface.co/'+r[2]+'">'+r[1]+'</a>';
 const size=r=>r[4]>=1000?'1.56 TB':r[4]+' GB';
 const html='<p>Choose the memory you can use for inference and the job you want help with. Start with the smaller model if it passes your own test. These are trial recommendations, not measured speed or accuracy rankings.</p>'+
 '<div class="model-choice"><label>Memory type<select id="memory-kind"><option>Mac / shared memory</option><option>Dedicated GPU VRAM</option><option>CPU / system RAM</option></select></label><label>Installed capacity<select id="capacity">'+options(hardwareModels.map(r=>r[0]))+'</select></label><label>Engineering job<select id="work-type">'+options(jobs)+'</select></label><div id="model-result" aria-live="polite"></div></div>'+
 '<p>Choose the next lower tier if you are between sizes. On a PC with 64 GB RAM and a 12 GB graphics card, pick 12 GB for GPU-only inference. For a 32 GB Mac, select shared memory and 24–32 GB. For a cluster, count combined memory only if your runtime can split the model across those devices.</p>'+
 '<h2 id="hardware-guide">What to try on your hardware</h2><p>The table gives a different example job at each tier. The picker above can recommend a smaller model for a simpler task. Links open the exact download repositories. Sizes cover the main weight files only, not the image projector, context cache, operating system, solver or CAD application.</p>'+
 '<div class="table-scroll"><table><thead><tr><th>Memory tier</th><th>Model and download</th><th>Try it for</th></tr></thead><tbody>'+hardwareModels.map(r=>'<tr><td>'+r[0]+'</td><td>'+link(r)+'<br>'+r[3]+' · '+size(r)+'</td><td>'+r[5]+'</td></tr>').join('')+'</tbody></table></div>';
 function mount(article){
  const kind=article.querySelector('#memory-kind'),capacity=article.querySelector('#capacity'),job=article.querySelector('#work-type');
  capacity.value='3';
  function update(){
   const index=choices[job.value][capacity.value];
   const row=index===3 && job.value==='1'?inkling:hardwareModels[index];
   const advice=['The OS and CAD share this pool. Check free memory with your project open.','Keep space for the display, context and GPU buffers. Offloading to system RAM can be slower.','Use a CPU-compatible build. Large models may fit but run too slowly for interactive work.'][kind.selectedIndex];
   const trial=index<2?'Use text only for preparation: list missing inputs, units and questions. Do not rely on it to complete the design. '+row[5]:trials[job.value];
   article.querySelector('#model-result').innerHTML='<strong>Try '+link(row)+'</strong><p>'+row[3]+' · '+size(row)+' of weights. '+advice+(index===3 && kind.selectedIndex!==1?' With only 24 GB shared and CAD open, try the 16 GB tier first.':'')+'</p><p>'+trial+'</p>';
  }
  for(const select of [kind,capacity,job])select.addEventListener('change',update);
  update();
 }
 return {html,mount};
}
const modelPicker=hardwareGuide();
const workshop=[{
 id:'setup',name:'Set up',hw:'01 / 04',engine:'Laptop tools · Agent skills · Mac, Windows and Linux',html:
`<p>Start with one drawing tool and one folder you can back up. You can do the paper build with just a browser and printer. Add a solver or a model only when you have a question for it.</p>
<h2 id="agent-setup">Ask your agent to set up the laptop</h2>
<p>Copy this into an agent that can use your terminal. Tell it what you’re building and where to work. Have the <a href="assets/engineering-skills.zip" download>skills ZIP</a> handy. Review the proposed changes before saying yes.</p>
<pre><code class="language-prompt">Set up this laptop for a local hardware engineering project. Work in my chosen project folder. Ask which project and agent I use if unclear. Do not edit existing designs.

1. Inspect first. Report OS, CPU architecture, RAM, free disk, GPU if available, existing tools, versions and paths. Check Python 3.10+, Git, FreeCAD and the agent’s skills directory. Say what’s already usable, missing or optional. A paper Pip only needs a browser and printer.

2. Show me a minimal, OS-specific plan with official sources, download sizes if known and exact commands. Ask before installing, changing settings or downloading models. No global Python packages, replacing files, hardware flashing or powering equipment. If you cannot run a step, give me the command and wait for its output.

3. After approval, install only missing essentials. Use a new project folder if needed. Initialise Git only if this is not already a repository. Create or reuse a project .venv and exclude it from Git. Review the PALWARE skills ZIP I provide before merging the individual folders into .agents/skills (Codex) or .claude/skills (Claude Code). Preserve existing skills. For Pip CAD add OpenSCAD. Only add KiCad, solvers, a slicer, Blender, FFmpeg or a local model if my task needs them.

4. Verify, don’t assume. Show Git version and status, the environment Python version and interpreter path, and confirm it is isolated. In a fresh scratch folder run the appropriate engineering-process or robot-process project.py init and check. Expect the concept phase in DRAFT. Ask the agent to locate its SKILL.md. In FreeCAD create a 20 × 15 × 5 mm solid, export STEP, reopen and confirm all three dimensions in mm. For Pip render pip.scad with OpenSCAD. Test any optional tools with a small example. If a GUI or printer needs me, give me precise checks and mark them NOT RUN until confirmed.

5. Return a short checklist: tool, version, test, actual evidence, PASS / FAIL / NOT RUN, and next fix. List every file or setting changed and how to reopen the project after a restart.</code></pre>
<h2 id="basics">Install the basics</h2>
<p>Download <a href="https://www.freecad.org/downloads.php">FreeCAD</a>, <a href="https://www.python.org/downloads/">Python 3.10 or newer</a> and <a href="https://git-scm.com/downloads">Git</a>. Use a normal user account. Keep your project outside any public website folder.</p>
<ul><li>Mac: choose Apple silicon or Intel in About This Mac. Install the matching FreeCAD build in Applications. Use Terminal.</li><li>Windows: use the Windows installers. Open a new PowerShell window after installing and check the Python launcher.</li><li>Linux: install Git, Python 3 and its venv package through your distribution. For Ubuntu use <code>sudo apt install git python3 python3-venv</code>. Use the FreeCAD build for your architecture.</li></ul>
<h2 id="folder">Make a clean workspace</h2>
<p>Mac or Linux, in a folder you own:</p>
<pre><code class="language-sh">python3 --version
git --version
mkdir bench-pip
cd bench-pip
git init
python3 -m venv .venv
. .venv/bin/activate</code></pre>
<p>Windows PowerShell:</p>
<pre><code class="language-powershell">py -3 --version
git --version
mkdir bench-pip
cd bench-pip
git init
py -3 -m venv .venv
.\.venv\Scripts\python.exe --version</code></pre>
<p>Add <code>.venv/</code> to <code>.gitignore</code>. Put the <a href="#download">skill pack</a> in this folder. The tracker needs only standard Python. Use the environment’s Python for extra packages; FreeCAD and Blender have their own interpreters.</p>
<h2 id="cube">Test the path from CAD to a file</h2>
<p>Open FreeCAD, create a document and switch to Part. Add a cube. In Data set Length to 20 mm, Width to 15 mm and Height to 5 mm. Save the editable FCStd file. Select the solid, export STEP, then import that STEP into a new document. Measure the long edge. If it’s not 20 mm, fix units before making anything.</p>
<h2 id="extras">Add tools by job</h2>
<ul><li><a href="https://openscad.org/downloads.html">OpenSCAD</a> opens Pip’s editable dimensions. <a href="https://www.kicad.org/download/">KiCad</a> handles circuits and boards.</li><li>FreeCAD FEM with <a href="https://gmsh.info/">Gmsh</a> and <a href="https://www.calculix.de/">CalculiX</a> checks bending. Set solver paths in FEM preferences; compare a simple beam with a hand calculation first.</li><li><a href="https://mujoco.org/">MuJoCo</a> tests joints and contact. <a href="https://gazebosim.org/docs/">Gazebo</a> is useful when sensors and ROS 2 matter. Skip both for paper.</li><li><a href="https://www.prusa3d.com/page/prusaslicer_424/">PrusaSlicer</a> previews layers. Use FreeCAD CAM for milling only with a shop-approved setup and postprocessor.</li><li><a href="https://www.blender.org/download/">Blender</a> makes product stills. For the optional media scripts install <a href="https://ffmpeg.org/download.html">FFmpeg</a> and use <code>python -m pip install numpy "Pillow&gt;=10.1"</code> in the virtual environment.</li></ul>
<p>Save a version before each experiment. Inspect <code>git status</code>, stage only intended files and commit them. Keep a separate backup of drawings, notes and raw test data.</p>
<h2 id="skills">Add skills to your agent</h2>
<p>A skill is a short set of instructions your agent reads when it needs to do a job. You don’t need to train a model. The pack includes checklists, blank records and scripts. It doesn’t install CAD software or give the agent control of a machine.</p>
<h2 id="download">Get the pack</h2>
<p><a download href="assets/engineering-skills.zip">Download the 37 skills (ZIP)</a>. Extract it into a temporary folder. Open <code>skills/engineering-process/SKILL.md</code> in a text editor and review the scripts before letting an agent run them.</p>
<h2 id="install">Put it in one project</h2>
<ul><li><strong>Codex or another agent using .agents:</strong> put the extracted <code>skills</code> folder inside <code>.agents</code> at your project root. You should have <code>.agents/skills/engineering-process/SKILL.md</code>.</li>
<li><strong>Claude Code:</strong> use <code>.claude/skills/</code> instead. Replace <code>.agents</code> with <code>.claude</code> in all example paths, including commands suggested by the agent.</li>
<li><strong>Plain local chat:</strong> attach the process SKILL.md and the SKILL.md for just the current task. Supply the corresponding template and save the result yourself. A model server alone can’t see your folders.</li></ul>
<p>If you already have skills, merge the individual folders after reviewing name conflicts. Keep scripts and templates inside each skill. Avoid a second nested <code>skills/skills</code>. Reopen the project or start a fresh agent session.</p>
<h2 id="choose">Pick one route</h2>
<p>Use <code>engineering-process</code> for a lamp, enclosure or fixture. Use <code>robot-process</code> for a moving desk companion. Each route has one coordinator and the same 16 phase names. Keep one prefix throughout a project. The coordinator delegates each step to a fresh subagent. Its first action must be to invoke the assigned skill. Use a host that supports subagents, skill calls and visible execution traces; otherwise the route stops.</p>
<ul><li>Define it: concept, requirements, standards, architecture.</li><li>Design it: sizing, cad, electronics, simulation.</li><li>Prepare it: drawings, bom, dfm, cam.</li><li>Prove it: assembly, verification, pilot, release.</li></ul>
<p>For example, <code>engineering-bom</code> prepares a parts list. Both routes can use <code>engineering-render</code>, <code>engineering-video</code> and <code>engineering-web-gif</code> for optional presentation work.</p>
<h2 id="test">Check it works</h2>
<p>From the project root, create a fresh example. On Windows use <code>py -3</code> instead of <code>python3</code>.</p>
<pre><code class="language-sh">python3 .agents/skills/engineering-process/project.py init hardware/bracket/A
python3 .agents/skills/engineering-process/project.py check hardware/bracket/A</code></pre>
<p>Expect <code>Next: engineering-concept DRAFT</code>. If that folder already exists, use only check. Ask your agent:</p>
<blockquote><p>Invoke engineering-process. Delegate the concept step to a fresh subagent whose first action is to invoke engineering-concept. Show me the first call and check its work. For a removable desk bracket, compare two ways of attaching it without drilling and a buy or reuse option. Fill the controlled brief.md in hardware/bracket/A, including sketches, the trade study and reversal threshold. Record unknown loads with impact, owner and next measurement. Run the structure check below and stop for review.</p></blockquote>
<pre><code class="language-sh">python3 .agents/skills/engineering-process/project.py validate hardware/bracket/A engineering-concept</code></pre>
<blockquote><p>Expect 13 numbered sections and six tables. Check whether the evidence supports the recommendation; a pending decision is not approval.</p></blockquote>
<p>Check the file yourself. If the agent can’t locate the instructions, give it the exact paths. If Python reports a missing template, check that you copied the whole pack. The tracker checks records, not whether a bracket will hold.</p>`
},{
 id:'models',name:'Pick a local model · Dec 2026',hw:'02 / 04',engine:'Open weights · 20 December 2026',mount:modelPicker.mount,html:modelPicker.html+
`<h2 id="muse">24 GB GPU or 32 GB Mac · Muse Glimmer 1.5</h2>
<p><a href="https://research.meta.ai/blog/muse-glimmer-1-5">Meta’s December 18 release</a> is a dense 30B multimodal model. For CAD scripting and firmware, start with a short text-only task. Ask it to move Pip’s pivot, update the clearance calculation and run the check. Its coding and tool-use results are not evidence that the joint fits.</p>
<p>The <a href="https://huggingface.co/meta-models/Muse-Glimmer-1.5-30B-GGUF/tree/main">official GGUF</a> is 15.7 GB for the main weights. Add 1.66 GB for vision and optionally 1.88 GB for the speculative decoding assistant, plus working memory. Meta targets INT4 at Apple silicon, CPUs, AMD, Intel and earlier NVIDIA GPUs. For NVIDIA Blackwell or newer, also check <a href="https://huggingface.co/meta-models/Muse-Glimmer-1.5-30B-NVFP4">NVFP4</a> with a compatible runtime.</p>
<p>For electronics, compare <a href="https://huggingface.co/unsloth/Inkling-2-Mini-GGUF">Inkling 2 Mini</a> with Muse on the same labelled schematic. Count wrong or missing pins against the datasheet before picking one.</p>
<h2 id="shortlist">Original weights · workstation and cluster reference</h2>
<p>These are the original checkpoints for the larger options above, not the quantized downloads. The list is ordered by published weight size, <strong>not a proven Pareto ranking</strong>. A newer release earns a place on the frontier only if it beats every smaller option on the same engineering task.</p>
<div class="table-scroll"><table><thead><tr><th>Current release</th><th>Published weights</th><th>What to check</th></tr></thead><tbody>
<tr><td><a href="https://huggingface.co/thinkingmachines/Inkling-2-Mini">Inkling 2 Mini</a></td><td>19.5 GB</td><td>26.4B total. For a laptop, check this footprint before Small. Give it a dimensioned sketch and ask which dimensions are missing before it writes CAD code.</td></tr>
<tr><td><a href="https://huggingface.co/mistralai/NemoChonk-Nano-95B-A7B-Preview">Mistral 5 Nano Preview</a></td><td>63.3 GB</td><td>95.2B total, 6.7B active. Try extracting pin numbers and supply limits from a datasheet image. Check every value against the original. Do not assume it fits a 64 GB machine.</td></tr>
<tr><td><a href="https://huggingface.co/Qwen/Qwen4-35B-A3B">Qwen4-35B-A3B</a></td><td>114 GB</td><td>For a 48–64 GB computer, check a quantized build, not the original. Ask it to change a CAD dimension and reopen the STEP file. The 35B name excludes extra embeddings and prediction weights.</td></tr>
<tr><td><a href="https://huggingface.co/mistralai/NemoChonk-Flash-422B-A24B-Preview">Mistral 5 Flash Preview</a></td><td>258.3 GB</td><td>422.1B total, 24.1B active. Repeat Nano’s pin audit with the same pages. Count wrong connections and missed limits before deciding whether the extra memory helps.</td></tr>
<tr><td><a href="https://huggingface.co/zai-org/GLM-5.3-Flash">GLM-5.3-Flash</a></td><td>328 GB</td><td>320B total, 18B active. Try matching schematic labels to a datasheet pin table. Verify every pin. Flash is a separate checkpoint from GLM-5.3.</td></tr>
<tr><td><a href="https://huggingface.co/thinkingmachines/Inkling-2-Small">Inkling 2 Small</a></td><td>390 GB</td><td>594B total, 17B active. Compare a schematic with its BOM and flag conflicting designators and values. Repeat on Mini to see what the larger model catches.</td></tr>
<tr><td><a href="https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1214">DeepSeek-V4.1-Flash-1214</a></td><td>510 GB</td><td>Test a drawing change across CAD, the parts list and inspection plan. The 552B backbone alone understates the footprint. The publisher lists 1017 and 1214; I could not verify a 1207 checkpoint.</td></tr>
<tr><td><a href="https://huggingface.co/moonshotai/Kimi-K3.1-Pro">Kimi K3.1 Pro</a></td><td>1.56 TB</td><td>2.8T total, 104B active. Try recreating a part from a drawing, then check dimensions and tolerances independently.</td></tr>
</tbody></table></div>
<p>Sizes are rounded decimal sizes of the primary weight shards, excluding separate speculative decoding files. They are not RAM requirements. Precisions differ. Budget extra memory for context, vision, the runtime and your CAD tools. On a smaller laptop, use a compatible smaller conversion only if it fits and passes the trial below; otherwise use a separate inference machine.</p>
<p>Both Inkling releases use Apache 2.0. The Mistral previews use the <a href="https://huggingface.co/mistralai/NemoChonk-Nano-95B-A7B-Preview/blob/main/LICENSE.md">Mistral 5 Ecosystem Open-Weight License</a>. Check its separate agreement requirements for model hosting businesses and organizations above $1 billion in annual revenue.</p>
<h2 id="glm54">GLM-5.4 · hosted CAD demonstration</h2>
<p><a href="https://docs.z.ai/guides/llm/glm-5.4">Z.ai shows a six-axis robot arm modeled in FreeCAD</a>. I could verify API access but not a downloadable GLM-5.4 checkpoint from <a href="https://huggingface.co/zai-org/models">the publisher</a>. It stays outside the local list. A demonstration does not establish dimensional accuracy, joint clearance or safe operation.</p>
<h2 id="benchcad">What Kimi actually demonstrated</h2>
<p><a href="https://huggingface.co/moonshotai/Kimi-K3.1-Pro#evaluation">Moonshot reports</a> BenchCAD scores of <strong>72.8 without tools</strong> and <strong>92.7 with tools</strong> for K3.1 Pro. It sampled 1,000 Vision2Code cases at maximum reasoning effort and used Claude Code for the tool run. That tests image-to-code reconstruction, not manufacturability or board function. The comparison used DeepSeek 1017, not 1214, and does not score GLM-5.3-Flash.</p>
<h2 id="evidence">Where the size comparison stops</h2>
<p>The <a href="https://huggingface.co/STAR-future/Trinity">3.56T Trinity checkpoint</a> lists 1.97 TB of weights. It is a capacity reference only. Prediction loss on chip-design papers does not tell us whether a circuit works.</p>
<p>For multi-device runs, check that the runtime supports the exact architecture, sharding and interconnect. Benchmark one real job before buying hardware. No local speed or memory measurements were made for this guide.</p>
<h2 id="mechanical">How to judge engineering results</h2>
<p id="reconstruction">A valid CAD shape can still be the wrong size. Check <a href="https://arxiv.org/pdf/2608.09296">engineering constraints and manufacturability</a> separately from <a href="https://arxiv.org/pdf/2605.10873">image reconstruction</a>.</p>
<p id="electronics">For analog circuits, <a href="https://github.com/levantlabs/circuitrubric-bench">CircuitRubric</a> tests topology and sizing, not electrical performance. I found no comparable circuit scores for these exact releases. Check simulation results and test <a href="https://arxiv.org/pdf/2611.08175">PCB routing</a> separately.</p>
<h2 id="run">Run a local text-only trial</h2>
<p>Use a current <a href="https://github.com/ggml-org/llama.cpp/releases">llama.cpp</a> build with support for the model you selected. On Mac with Homebrew use <code>brew install llama.cpp</code>. This example uses the 48–64 GB tier, not necessarily your picker result. Check the size and compatibility of <a href="https://huggingface.co/unsloth/Qwen4-35B-A3B-GGUF">this Qwen4 conversion</a> before running the command. It downloads the model and disables vision. This is not a BenchCAD reproduction.</p>
<pre><code class="language-sh">llama-server -hf unsloth/Qwen4-35B-A3B-GGUF:UD-Q4_K_M --no-mmproj -c 4096 --host 127.0.0.1 --port 8080</code></pre>
<p>Open <code>http://127.0.0.1:8080</code>. For a compatible agent set its OpenAI-compatible base URL to <code>http://127.0.0.1:8080/v1</code> and select the model reported by <code>/v1/models</code>. Check its tool support and disable cloud fallback before using private files. Stop the server with Ctrl+C.</p>
<h2 id="trial">Give each model the same bench test</h2>
<blockquote><p>A panel is 90 ± 0.5 mm wide. Its slot is 91 ± 0.3 mm. Find the worst-case total clearance. Write a Python assertion, then tell me the panel material.</p></blockquote>
<p>Look for 90.7 − 90.5 = 0.2 mm, a passing check with sensible floating-point tolerance, and “material unknown”. Run the check. Then ask it to edit a real part and reopen the export to verify dimensions. Compare correct results, time and memory with CAD open. Reject a model that invents specifications even if it types faster.</p>
<p>For electronics, give every candidate the same verified component data and circuit brief. Check pin numbers, absolute maximum ratings and unpowered states. Simulate the netlist across the specified input and load range. Run KiCad ERC and DRC on the actual design and review every exception. Record correct results, peak memory and elapsed time separately. A clean report is not authorization to energize hardware.</p>`
},{
 id:'process',name:'Take a design from idea to build',hw:'03 / 04',engine:'Two worked examples · 16 steps',html:processLesson(new URLSearchParams(location.search).get('route')==='robot')
},{
 id:'pip',name:'Design Pip, a desktop robot',hw:'04 / 04',engine:'One joint · paper prototype · no power',html:
`<p>What makes a little robot look curious? <a href="https://pollen-robotics.com/reachy-mini/">Pollen Robotics’ Reachy Mini</a> uses expressive movement. Pip explores just one gesture: a head tilt. This is our own two-piece mechanism, not a replica or a powered kit.</p>
<h2 id="pip-c">Pip C · testing the full process</h2>
<p>We moved the pivot 4 mm down. Across 121 positions the minimum modeled top clearance rose from 1.79 to 5.79 mm. Even if the pivot sits 2 mm high, the model leaves 3.79 mm. That single error check does not cover the real servo, wiring or guard.</p>
<p><a download href="assets/pip-c.zip">Download Pip C</a> · <a href="assets/pip-c.pdf">View the revised fit drawing</a> · <a download href="assets/pip-c-skills.zip">Get the original skills for the Pip C audit</a></p>
<p>All 17 robotics skills were used, including plans for blocked phases. Four digital tests passed. Six physical tests have not run. No hardware or manufacturing approval. The render below is B, not C.</p>
<p>Pip C predates mandatory subagents. Extract Pip C and its original skills into one directory, separate from the latest pack. From that directory run <code>python3 skills/robot-process/project.py audit Pip-C --level digital</code>. Try <code>physical</code> or <code>production</code> instead to see the review hold. The auditor checks the records, not the truth of a sign-off.</p>
<h2 id="pip-b">Pip B · the digital prototype</h2>
<img src="assets/pip-b.jpg" width="960" height="720" style="width:100%;height:auto" alt="Concept render of Pip with a tilted lime face, cream upright and black desk base">
<p>Concept render, not a photograph. The controller and power supply sit off-board. The mount, guard and wiring still need bench review.</p>
<p><a download href="assets/pip-b.zip">Download Pip B · 3.8 MB ZIP</a> · <a href="assets/pip-b.pdf">View the fit drawing</a>. Start with README.md. Includes FreeCAD, STEP, flat STLs, Blender, the BOM, wiring schedule, ESP32 sketch and test records.</p>
<p>We checked 121 positions from −15° to +15°. The conservative top clearance falls to 1.79 mm. A pivot mounted just 2 mm too high would lose that margin. The sketch compiled and the motion logic passed a host test. Motor output is locked. No parts have been made or powered. Verify the actual servo, retention, current limits and calibration before building.</p>
<h2 id="try-tilt">Try the gesture</h2>
<div class="pip-demo"><svg viewBox="0 0 240 240" role="img" aria-label="Front view of Pip with a tilting head on a fixed backing plate"><rect x="30" y="24" width="180" height="210" rx="9" fill="#f3efde" stroke="#141411" stroke-width="2"/><path d="M120 28v13 M105 30l4 13 M135 30l-4 13" stroke="#141411" stroke-width="2"/><g id="face"><rect x="52.5" y="42.75" width="135" height="82.5" rx="13.5" fill="#ceff35" stroke="#141411" stroke-width="2"/><path d="M115 43h10l-5 9z"/><rect x="78" y="65" width="13" height="27" rx="6"/><rect x="149" y="65" width="13" height="27" rx="6"/><circle cx="120" cy="84" r="3" fill="#ff501d"/><path d="M106 103q14 12 28 0" fill="none" stroke="#141411" stroke-width="3"/></g><text x="120" y="185" text-anchor="middle" font-family="heavy" font-size="36">PIP / 01</text></svg>
<label for="tilt">Head tilt · <output for="tilt">0°</output></label><input id="tilt" type="range" min="-15" max="15" value="0" step="1"></div>
<h2 id="target">1. Pick a gesture</h2>
<p>Move the slider. The orange dot is the pivot. Our target: a 120 × 140 mm back with a head that turns 15° each way without sticking or crossing the outside edge. Revision A is a hand-operated mock-up. We’ll test the shape before picking a motor.</p>
<pre><code class="language-sh">python3 .agents/skills/robot-process/project.py init hardware/pip/A</code></pre>
<p>Use the <a href="recipe.html?id=setup#skills">skills guide</a> first, or follow on paper. Use the <a href="recipe.html?id=process&amp;route=robot">robot process guide</a> and ask <code>robot-concept</code> to compare a central pivot with a hinge below the chin. A central pivot keeps the swept area small and puts a symmetrical head close to balance.</p>
<h2 id="parts">2. Gather the parts</h2>
<p><a download href="assets/pip.svg">Download the A4 cut sheet (SVG)</a>. Open it in a browser, print at actual size with margins and headers off. Measure the 50 mm bar. If it’s wrong, fix print scaling first.</p>
<ul><li>P-01: one 120 × 140 mm card back.</li><li>P-02: one 90 × 55 mm card head.</li><li>F-01: one small split pin that fits a 3 mm hole and has a wider cap. Tape to cover the legs.</li></ul>
<p>Tools: ruler, scissors, a suitable hole punch and a protractor. Use adult help for cutting and punching. Keep small parts away from young children. A folded card stand is optional for display; test flat first.</p>
<h2 id="geometry">3. Check the sweep before cutting</h2>
<p>Place the pivot 60 mm from the left of the back and 40 mm down. Centre the head on that point. Treat the rounded head as a rectangle for a conservative estimate.</p>
<p>At 15°, the top corner rises 45 × sin(15°) + 27.5 × cos(15°) ≈ 38.2 mm above the pivot. That leaves about 1.8 mm at the top. The sideways reach is 45 × cos(15°) + 27.5 × sin(15°) ≈ 50.6 mm, leaving 9.4 mm each side. Both increase over this small angle range. Hole placement matters more at the top.</p>
<h2 id="model">4. Edit the CAD</h2>
<p><a download href="assets/pip.scad">Download Pip’s OpenSCAD source</a>. Open it in <a href="https://openscad.org/">OpenSCAD</a>. Press F5, switch to top view and set angle to −15, 0 and 15 in turn. Use a plain minus sign in code. The model shows bare panels with a display gap, not fastener fit. Set part to “head” or “back” to inspect a single part. Use F6 to render.</p>
<p>Try making the head 65 mm tall instead of 55. Keep the pivot centred by changing the head’s top distance to 32.5 mm. Recalculate the top envelope. What needs to move? Keep the original as revision A and update the drawing and cut sheet together for B.</p>
<h2 id="assemble">5. Assemble revision A</h2>
<p>Cut around both outlines. Punch the two marked centres over a protected surface. Put the face over the back and insert the split pin from the front. Spread and tape the legs on the reverse without clamping the head tight. Align the top triangle with the middle tick. Prop it against a book.</p>
<h2 id="test">6. Prove the motion</h2>
<p>Use a protractor at the pivot. Turn left, centre, right, centre ten times by hand. Check both extremes and the path between. Record the smallest gap, any binding and any tearing. Pass only if the head reaches both targets every cycle, stays inside the back and the joint remains intact. Don’t write PASS before trying it.</p>
<blockquote><p>Ask robot-verification: “Make TEST-01 for my ±15° sweep. Leave actual values blank. If I measure rubbing at the top, which two dimensions should I check first?”</p></blockquote>
<h2 id="next-build">7. Plan a powered revision</h2>
<p>First weigh the moving face and measure the offset of its centre of mass from the pivot. For a 20 g head with a 5 mm offset, the worst gravity moment is 0.020 × 9.81 × 0.005 ≈ 0.001 N·m. That excludes friction, acceleration and any new bracket.</p>
<p>Ask robot-sizing for a load budget, then robot-cad for a supported shaft, mounting bracket and guarded gap. Compare actual torque and current curves at the intended speed, not stall torque alone. Check the mounting, limits, power supply, disconnect and unexpected startup with a competent reviewer before powering anything. A slow simulated tilt is the next test, not an approval to drive a motor.</p>`
}];
