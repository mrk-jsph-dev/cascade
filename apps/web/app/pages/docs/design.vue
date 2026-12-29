<template>
  <DocsArticle path="/docs/design">
    <p>
      A project is one canvas, or several pages of it. Draw boxes and arrows as you would on a
      whiteboard, and say what they are when you know. Nothing asks you to choose a kind of design
      first.
    </p>

    <h2>Draw</h2>
    <ul>
      <li>
        <strong>Pick a tool and drag.</strong> The toolbar is at the bottom, and each tool's key is the first letter
        of its name: <kbd>b</kbd> for a box, <kbd>a</kbd> for an arrow, <kbd>t</kbd> for text. Type to label what you drew.
        <kbd>Escape</kbd> or a click elsewhere keeps the text.
      </li>
      <li>
        <strong>Clean shapes from the pen.</strong> Draw a rough box, oval, diamond, line or arrow with the pen
        (<kbd>p</kbd>) and hold still for a moment before you lift it. Without the pause, your line stays as you drew it.
      </li>
      <li>
        <strong>Move around.</strong> Scroll in any direction. Pinch, or hold <kbd>⌘</kbd> (<kbd>Ctrl</kbd> on Windows and Linux)
        while you scroll, to zoom.
      </li>
      <li>
        <strong>Arrows hold on.</strong> Start and end an arrow on two items, and it follows when you move them. Where
        two lines cross, one hops over the other, so a crossing never looks like a joint.
      </li>
      <li>
        <strong>Everything works the same way.</strong> Boxes, components, services and stages can all be moved,
        resized, copied, grouped and put in front of or behind each other. Hold <kbd>Alt</kbd> while you drag to
        leave a copy behind, or drop an item on the bin that appears above the tools to delete it.
      </li>
      <li>
        <strong>Several of the same.</strong> <strong>Keep the tool selected</strong> in the toolbar’s menu, or <kbd>k</kbd>, lets you draw one after another.
      </li>
      <li>
        <strong>Undo</strong> takes back one action at a time. Copy and paste also work between projects.
      </li>
    </ul>

    <h2>Say what things are</h2>
    <ul>
      <li>
        This is optional: a box can stay a box. When you know what it is, select it and choose
        <strong>What is this?</strong>, or press <kbd>/</kbd>. It turns into the card of a component, a cloud service or
        a pipeline stage, and keeps its text, place, color and arrows.
      </li>
      <li>
        With nothing selected, <kbd>/</kbd> searches everything you can add: try “postgres”, “bucket” or “deploy”. All of it can go
        on the same page.
      </li>
      <li>
        The first cloud service you add chooses the project's cloud: Azure, AWS or Google Cloud. A
        project has one main cloud. Name anything that runs elsewhere in your own words.
      </li>
    </ul>

    <h2>What an arrow means</h2>
    <p>It follows from what the arrow joins.</p>
    <table>
      <thead>
        <tr>
          <th scope="col">
            Between
          </th>
          <th scope="col">
            Meaning
          </th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Two components</td>
          <td>A connection, such as a request, a message or a database call. Where that is not clear, it is a draft until you say.</td>
        </tr>
        <tr>
          <td>Two cloud services</td>
          <td>A connection between them, with a label of your own.</td>
        </tr>
        <tr>
          <td>Two pipeline stages</td>
          <td>The second stage waits for the first.</td>
        </tr>
        <tr>
          <td>A component and a cloud service</td>
          <td>The component runs on the service.</td>
        </tr>
        <tr>
          <td>Anything else</td>
          <td>A plain arrow. It gets a meaning when both ends have a type.</td>
        </tr>
      </tbody>
    </table>

    <h2>See it as one, or in full</h2>
    <p>
      A payment service can be one card in the big picture and a drawing of its own when you look inside.
    </p>
    <ul>
      <li>
        Select what belongs together and choose <strong>Show as one card</strong>, or press <kbd>Shift</kbd>+<kbd>g</kbd>.
        The items become a group with a name, shown as a single card. <strong>Open</strong>, a double-click or the
        same keys show them again.
      </li>
      <li>
        A group has a frame. Select it and drag a side or a corner to make room in it; the room stays when you move
        items around or take one out. Drag the frame to move the whole group, or select the items inside to move only
        them. An item dropped inside joins the group, and one dropped outside leaves it.
        <strong>Fit frame to items</strong> in Details takes spare room away again.
      </li>
      <li>
        For the whole page, choose <strong>Show all as one card</strong> in the project menu, or press the keys with nothing selected.
      </li>
      <li>
        A group can be connected like anything else: draw an arrow from one group to another. Arrows to an item
        inside a closed group stay attached to that item.
      </li>
      <li>
        The plan always describes what is inside, open or closed. An arrow to a whole group is listed with
        a request to ask what it stands for.
      </li>
    </ul>

    <h2>Add what it must do</h2>
    <p>
      Select a component or a connection and open <strong>Requirements</strong>, or open Details with nothing selected
      for the whole system. Seven questions cover it, such as “How fast must it be, and for how many?” (scalability),
      “What if it fails?” (reliability) and “Who may use it?” (security). Answer the ones that matter. Cascade never suggests a
      target number. <kbd>r</kbd> shows them on the canvas.
    </p>
    <p>
      Technologies, patterns, environments, pipeline steps and decisions are in Details too. All of it is optional.
    </p>

    <h2>Review and generate the plan</h2>
    <p>
      Nothing is reported while you draw. <strong>Review</strong>, a tab of the sidebar, lists errors, warnings and open decisions, many with
      a one-step fix; <NuxtLink to="/docs/rules">Validation rules</NuxtLink> has every check with its reason.
      <strong>Generate plan</strong>, or <kbd>g</kbd>, first asks about boxes without a type: choose one, put the box in the plan as an open
      question, or leave it out. The ZIP then has:
    </p>
    <ul>
      <li>
        <code>PLAN-PROMPT.md</code>, which asks your coding agent to plan first and wait for your approval.
      </li>
      <li>
        <code>technical-design.md</code>, and <code>non-functional-requirements.md</code>,
        <code>engineering-patterns.md</code> and <code>verification-criteria.md</code> when there is something to put in them.
      </li>
      <li>
        <code>cloud-design.md</code>, <code>pipeline.md</code> and <code>environments.md</code>, when the project has cloud
        services, stages or environments.
      </li>
      <li>
        <code>open-decisions.md</code>: what nobody has decided yet.
      </li>
      <li>
        A diagram of each page, and a JSON copy of the design that you can import again.
      </li>
    </ul>
    <p>
      Give it to your coding agent together with your business requirements, which it does not contain.
    </p>

    <h2>Before you use the example files</h2>
    <p>
      A plan can include Terraform files, a Bicep template for Azure and a GitHub Actions workflow. They are examples to
      adapt, and their README lists what they leave out. Cascade has never deployed them and never signs in to a cloud.
      The workflow stops with an error at each step Cascade cannot write. Read the files, fill in the values, and
      look at what <code>terraform plan</code> would create before you apply anything.
    </p>
  </DocsArticle>
</template>
