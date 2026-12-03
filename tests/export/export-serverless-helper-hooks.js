/* eslint-disable no-template-curly-in-string */

'use strict';

const sinon = require('sinon');
const assert = require('assert');

const { exportServerlessHelperHooks } = require('../../lib');

describe('Export Serverless Helper Hooks', () => {

	const sqsPermissions = ['iamStatement', { action: ['sqs:SendMessage'] }];
	const builtHooks = [['resource', { name: 'ExportQueue' }], ['function', { functionName: 'ExportQueueConsumer' }]];

	const roleStatement = ['iamStatement', {
		action: 'Sts:AssumeRole',
		resource: '${env:BATCH_EXPORT_ROLE_ARN}'
	}];

	const dlqConsumerProperties = {
		prefixPath: 'export',
		timeout: 15,
		batchSize: 1,
		maximumBatchingWindow: 1,
		eventProperties: { maximumConcurrency: 2 },
		rawProperties: {
			environment: {
				BATCH_EXPORT_ROLE_ARN: '${env:BATCH_EXPORT_ROLE_ARN}'
			}
		}
	};

	const sourceSnsTopic = [{
		name: 'exportRequested',
		scope: 'remote',
		serviceCode: 'batch',
		filterPolicy: { service: ['${self:custom.serviceCode}'] }
	}];

	let SQSHelper;

	beforeEach(() => {
		SQSHelper = {
			sqsPermissions,
			buildHooks: sinon.stub().returns(builtHooks)
		};
	});

	afterEach(() => {
		sinon.restore();
	});

	it('Should build the export hooks with the default properties when no options are received', () => {

		const hooks = exportServerlessHelperHooks(SQSHelper);

		assert.deepStrictEqual(hooks, [sqsPermissions, ...builtHooks, roleStatement]);

		sinon.assert.calledOnceWithExactly(SQSHelper.buildHooks, {
			name: 'export',
			mainQueueProperties: {
				generateEnvVars: false,
				visibilityTimeout: 1000,
				maxReceiveCount: 2
			},
			sourceSnsTopic,
			consumerProperties: {
				prefixPath: 'export',
				timeout: 900,
				batchSize: 1,
				maximumBatchingWindow: 1,
				eventProperties: {
					maximumConcurrency: 5
				},
				functionProperties: {
					memorySize: 3072
				},
				rawProperties: {
					environment: {
						BATCH_EXPORT_ROLE_ARN: '${env:BATCH_EXPORT_ROLE_ARN}'
					}
				}
			},
			dlqConsumerProperties
		});
	});

	it('Should build the export hooks with the default properties when empty options are received', () => {

		const hooks = exportServerlessHelperHooks(SQSHelper, { mainQueueProperties: {}, consumerProperties: { rawProperties: {} } });

		assert.deepStrictEqual(hooks, [sqsPermissions, ...builtHooks, roleStatement]);

		sinon.assert.calledOnceWithExactly(SQSHelper.buildHooks, sinon.match({
			consumerProperties: {
				prefixPath: 'export',
				timeout: 900,
				batchSize: 1,
				maximumBatchingWindow: 1,
				eventProperties: {
					maximumConcurrency: 5
				},
				functionProperties: {
					memorySize: 3072
				},
				rawProperties: {
					environment: {
						BATCH_EXPORT_ROLE_ARN: '${env:BATCH_EXPORT_ROLE_ARN}'
					}
				}
			}
		}));
	});

	it('Should build the export hooks merging the received main queue and consumer properties', () => {

		const hooks = exportServerlessHelperHooks(SQSHelper, {
			mainQueueProperties: {
				visibilityTimeout: 1800,
				maxReceiveCount: 5
			},
			consumerProperties: {
				timeout: 600,
				eventProperties: {
					maximumConcurrency: 10
				},
				functionProperties: {
					memorySize: 4096,
					layers: ['some-layer']
				},
				rawProperties: {
					environment: {
						SOME_VAR: 'some-value',
						BATCH_EXPORT_ROLE_ARN: 'overridden-role-arn'
					}
				}
			}
		});

		assert.deepStrictEqual(hooks, [sqsPermissions, ...builtHooks, roleStatement]);

		sinon.assert.calledOnceWithExactly(SQSHelper.buildHooks, {
			name: 'export',
			mainQueueProperties: {
				generateEnvVars: false,
				visibilityTimeout: 1800,
				maxReceiveCount: 5
			},
			sourceSnsTopic,
			consumerProperties: {
				prefixPath: 'export',
				timeout: 600,
				batchSize: 1,
				maximumBatchingWindow: 1,
				eventProperties: {
					maximumConcurrency: 10
				},
				functionProperties: {
					memorySize: 4096,
					layers: ['some-layer']
				},
				rawProperties: {
					environment: {
						SOME_VAR: 'some-value',
						BATCH_EXPORT_ROLE_ARN: '${env:BATCH_EXPORT_ROLE_ARN}'
					}
				}
			},
			dlqConsumerProperties
		});
	});
});
