/**
 * Monday.com Automation: Lead to Deal
 * Deployed on Render as a cron job
 * 
 * When a Lead's status changes to "Relevent after meeting" (index 103),
 * automatically create a Deal and link them together.
 * 
 * The Deals board has Mirror columns that will auto-populate:
 * - Agencies, Brokers, Lead date from the linked Lead
 */

// Get token from environment variable
const MONDAY_API_TOKEN = process.env.MONDAY_API_TOKEN;

if (!MONDAY_API_TOKEN) {
  console.error('Error: MONDAY_API_TOKEN environment variable is not set');
  process.exit(1);
}

const MONDAY_API_URL = 'https://api.monday.com/v2';

// Board IDs
const LEADS_BOARD_ID = '2149945918';
const DEALS_BOARD_ID = '2149945926';

// Column IDs
const LEAD_STATUS_COLUMN = 'lead_status';
const DEALS_LEAD_RELATION_COLUMN = 'board_relation_mkyaj45z'; // "Leads" column in Deals board
const LEAD_DEALS_RELATION_COLUMN = 'board_relation_mkxjph3v'; // "Deals" column in Leads board

// Status index for "Relevent after meeting"
const RELEVANT_AFTER_MEETING_INDEX = '103';

async function mondayQuery(query, variables = {}) {
  const response = await fetch(MONDAY_API_URL, {
    method: 'POST',
    headers: {
      'Authorization': MONDAY_API_TOKEN,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query, variables }),
  });
  
  const result = await response.json();
  
  if (result.errors) {
    console.error('Monday API Error:', result.errors);
    throw new Error(result.errors[0].message);
  }
  
  return result.data;
}

async function getLeadsWithRelevantStatus() {
  const query = `
    query {
      boards(ids: [${LEADS_BOARD_ID}]) {
        items_page(limit: 100) {
          items {
            id
            name
            column_values {
              id
              value
              text
            }
          }
        }
      }
    }
  `;
  
  const data = await mondayQuery(query);
  const items = data.boards[0]?.items_page?.items || [];
  
  // Filter for leads with "Relevent after meeting" status
  return items.filter(item => {
    const statusColumn = item.column_values.find(col => col.id === LEAD_STATUS_COLUMN);
    if (statusColumn && statusColumn.value) {
      try {
        const statusValue = JSON.parse(statusColumn.value);
        return statusValue.index === parseInt(RELEVANT_AFTER_MEETING_INDEX);
      } catch (e) {
        return false;
      }
    }
    return false;
  });
}

async function checkIfDealExists(leadId) {
  // Check if this lead already has a linked deal
  const query = `
    query {
      items(ids: [${leadId}]) {
        column_values(ids: ["${LEAD_DEALS_RELATION_COLUMN}"]) {
          value
        }
      }
    }
  `;
  
  const data = await mondayQuery(query);
  const dealsColumn = data.items[0]?.column_values[0];
  
  if (dealsColumn && dealsColumn.value) {
    try {
      const linkedDeals = JSON.parse(dealsColumn.value);
      return linkedDeals.linkedPulseIds && linkedDeals.linkedPulseIds.length > 0;
    } catch (e) {
      return false;
    }
  }
  return false;
}

async function createDealFromLead(lead) {
  console.log(`Creating deal for lead: ${lead.name} (ID: ${lead.id})`);
  
  // Create the deal with the lead's name
  const createMutation = `
    mutation {
      create_item(
        board_id: ${DEALS_BOARD_ID},
        item_name: "${lead.name.replace(/"/g, '\\"')}",
        column_values: "{\\"${DEALS_LEAD_RELATION_COLUMN}\\": {\\"linkedPulseIds\\": [{\\"linkedPulseId\\": ${lead.id}}]}}"
      ) {
        id
        name
      }
    }
  `;
  
  const createResult = await mondayQuery(createMutation);
  const newDeal = createResult.create_item;
  
  console.log(`Created deal: ${newDeal.name} (ID: ${newDeal.id})`);
  
  // Also update the lead to link back to the deal
  const linkBackMutation = `
    mutation {
      change_column_value(
        board_id: ${LEADS_BOARD_ID},
        item_id: ${lead.id},
        column_id: "${LEAD_DEALS_RELATION_COLUMN}",
        value: "{\\"linkedPulseIds\\": [{\\"linkedPulseId\\": ${newDeal.id}}]}"
      ) {
        id
      }
    }
  `;
  
  await mondayQuery(linkBackMutation);
  console.log(`Linked deal back to lead`);
  
  return newDeal;
}

async function run() {
  console.log('='.repeat(50));
  console.log(`Monday Lead-to-Deal Automation - ${new Date().toISOString()}`);
  console.log('='.repeat(50));
  
  try {
    // Get all leads with "Relevent after meeting" status
    const relevantLeads = await getLeadsWithRelevantStatus();
    console.log(`Found ${relevantLeads.length} leads with "Relevent after meeting" status`);
    
    let created = 0;
    let skipped = 0;
    
    for (const lead of relevantLeads) {
      // Check if deal already exists for this lead
      const dealExists = await checkIfDealExists(lead.id);
      if (dealExists) {
        console.log(`Skipping ${lead.name} - deal already exists`);
        skipped++;
        continue;
      }
      
      // Create the deal
      await createDealFromLead(lead);
      created++;
      
      // Small delay to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    
    console.log('-'.repeat(50));
    console.log(`Summary: ${created} deals created, ${skipped} skipped`);
    
  } catch (error) {
    console.error('Error running automation:', error);
    process.exit(1);
  }
}

// Run the automation
run();

