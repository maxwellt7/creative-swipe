import { workflow, node, trigger, newCredential, expr } from '@n8n/workflow-sdk';

const errorTrigger = trigger({
  type: 'n8n-nodes-base.errorTrigger',
  version: 1,
  config: { name: 'Workflow Error', position: [240, 300] },
  output: [{
    execution: { id: 'e1', url: 'https://growthgod.app.n8n.cloud/workflow/_/executions/e1', lastNodeExecuted: 'X', error: { message: 'Y' } },
    workflow: { id: 'w1', name: 'Reaction Ad — Daily' }
  }]
});

const sendAlert = node({
  type: 'n8n-nodes-base.gmail',
  version: 2.2,
  config: {
    name: 'Send Failure Alert',
    parameters: {
      resource: 'message',
      operation: 'send',
      sendTo: 'max@maxwellmayes.com',
      subject: expr('{{ "[Reaction Ads] Workflow FAILED — " + $json.workflow.name }}'),
      emailType: 'text',
      message: expr(
        '{{ "Execution URL: " + $json.execution.url + "\\n\\nLast node: " + ($json.execution.lastNodeExecuted || "unknown") + "\\n\\nError: " + ($json.execution.error?.message || "unknown") }}'
      ),
      options: { appendAttribution: false }
    },
    credentials: { gmailOAuth2: newCredential('Gmail – Max') },
    position: [540, 300]
  },
  output: [{ id: 'msg123' }]
});

export default workflow('reaction-ad-error-alert', 'Reaction Ad — Error Alert')
  .add(errorTrigger).to(sendAlert);
