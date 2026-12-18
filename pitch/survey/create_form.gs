/**
 * Creates the "Hostel food & protein" campus survey as a Google Form.
 *
 * How to run (2 minutes, from YOUR Google account):
 *   1. Open https://script.google.com → New project.
 *   2. Delete the sample code, paste this whole file, click Save.
 *   3. Choose the function createSurvey in the toolbar and click Run.
 *   4. Approve the permission prompt (it only creates a form in your Drive).
 *   5. Open View → Logs (or Execution log): copy the "Share this link" URL.
 *
 * The form collects no names, emails or phone numbers. Responses go to a
 * linked Google Sheet so the deck numbers can be calculated in one place.
 */
function createSurvey() {
  const form = FormApp.create('Hostel food & protein: 2-minute survey')
    .setDescription(
      'A 2-minute anonymous survey by students of our college for a food-tech case competition. ' +
      'No names, emails or phone numbers are collected. Only answer if you live in a hostel or PG.')
    .setCollectEmail(false)
    .setLimitOneResponsePerUser(false)
    .setProgressBar(true)
    .setConfirmationMessage('Thank you! Your answers help us design better food options for hostel students.');

  // ---- Section 1: about you --------------------------------------------
  form.addMultipleChoiceItem().setTitle('Where do you stay?').setRequired(true)
    .setChoiceValues(['College hostel (with a mess)', 'College hostel (no mess)', 'PG / rented room', 'Day scholar (not a hostel)']);

  form.addMultipleChoiceItem().setTitle('Which year are you in?').setRequired(true)
    .setChoiceValues(['1st year', '2nd year', '3rd year', '4th year / final', 'Postgraduate']);

  form.addMultipleChoiceItem().setTitle('Your hostel type').setRequired(false)
    .setChoiceValues(["Women's hostel", "Men's hostel", 'Co-ed', 'Prefer not to say']);

  // ---- Section 2: mess food & protein ------------------------------------
  form.addPageBreakItem().setTitle('Mess food & protein');

  form.addScaleItem().setTitle('How filling and nutritious is your mess food, on most days?')
    .setBounds(1, 5).setLabels('Very poor', 'Very good').setRequired(true);

  form.addMultipleChoiceItem().setTitle('How often do you add extra protein to your mess meals (eggs, paneer, chicken, whey, curd, sprouts…)?').setRequired(true)
    .setChoiceValues(['Never', 'Less than once a week', '1–2 times a week', '3–5 times a week', 'Almost every day']);

  form.addCheckboxItem().setTitle('How do you usually get that extra protein? (tick all that apply)')
    .setChoiceValues(['Boil eggs / cook in my room', 'Canteen or night canteen', 'Whey / protein powder', 'Order on a food-delivery app', 'Buy from a shop outside campus', "I don't add protein"])
    .showOtherOption(true);

  form.addMultipleChoiceItem().setTitle('Roughly how much do you spend a week on food OUTSIDE the mess (snacks, protein, orders)?').setRequired(true)
    .setChoiceValues(['₹0', 'Under ₹200', '₹200–500', '₹500–900', '₹900–1,500', 'Over ₹1,500']);

  form.addMultipleChoiceItem().setTitle('How often do you order food online on days you have already paid for the mess?').setRequired(true)
    .setChoiceValues(['Never', 'Once or twice a month', 'About once a week', '2–4 times a week', 'Almost every day']);

  // ---- Section 3: curfew & delivery -------------------------------------
  form.addPageBreakItem().setTitle('Curfew & delivery');

  form.addMultipleChoiceItem().setTitle('Does your hostel have a curfew or a time after which delivery riders cannot reach you?').setRequired(true)
    .setChoiceValues(['Yes, before 9 PM', 'Yes, 9–10 PM', 'Yes, 10–11 PM', 'Yes, after 11 PM', 'No curfew', 'Not sure']);

  form.addMultipleChoiceItem().setTitle('This semester, how many times has a food order failed, been cancelled, or arrived too late because of the curfew or gate rules?').setRequired(true)
    .setChoiceValues(['Never', 'Once', '2–4 times', '5 or more times', 'I never order at night']);

  form.addMultipleChoiceItem().setTitle('Where do you usually collect deliveries?')
    .setChoiceValues(['Main campus gate', 'Hostel gate', 'Hostel reception / room', 'Other'])
    .showOtherOption(false);

  // ---- Section 4: concept test ------------------------------------------
  form.addPageBreakItem().setTitle('Would you use this?')
    .setHelpText('Imagine your food app knows your mess menu. 90 minutes before dinner it says:\n\n' +
      '"Tonight\'s mess (aloo matar, roti, rice) is ~6g short on protein. Add paneer bhurji (+18g) for ₹70? ' +
      'It arrives with the hostel drop at 7:20 PM, before the mess opens. Delivery ₹6 (shared with 5 others)."');

  form.addScaleItem().setTitle('How likely are you to add a top-up like this, at least once a week?')
    .setBounds(1, 5).setLabels('Not at all likely', 'Very likely').setRequired(true);

  form.addMultipleChoiceItem().setTitle('What would you pay for one protein add-on (about 15–20g protein)?').setRequired(true)
    .setChoiceValues(['Under ₹40', '₹40–60', '₹60–80', '₹80–120', "I wouldn't buy it"]);

  form.addScaleItem().setTitle('How useful would an alert like "Order by 7:15 PM to get food before your 8 PM curfew" be?')
    .setBounds(1, 5).setLabels('Not useful', 'Very useful').setRequired(true);

  form.addMultipleChoiceItem().setTitle('Which would you use more?').setRequired(true)
    .setChoiceValues(['Protein top-ups with my mess meal', 'Curfew alerts / in-time ordering', 'Both equally', 'Neither']);

  form.addParagraphTextItem().setTitle('What stops you from ordering food on days you have mess? (optional)');

  // Responses → a linked Google Sheet in your Drive.
  const sheet = SpreadsheetApp.create('Hostel food survey: responses');
  form.setDestination(FormApp.DestinationType.SPREADSHEET, sheet.getId());

  Logger.log('Share this link:  ' + form.getPublishedUrl());
  Logger.log('Edit the form:    ' + form.getEditUrl());
  Logger.log('Responses sheet:  ' + sheet.getUrl());
}
