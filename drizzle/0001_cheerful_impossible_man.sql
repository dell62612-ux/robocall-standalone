CREATE TABLE `calls` (
	`id` int AUTO_INCREMENT NOT NULL,
	`campaignId` int NOT NULL,
	`leadId` int NOT NULL,
	`userId` int NOT NULL,
	`internalCallId` varchar(255) NOT NULL,
	`fromNumber` varchar(20),
	`toNumber` varchar(20) NOT NULL,
	`status` enum('registered','ongoing','ended','error') NOT NULL DEFAULT 'registered',
	`direction` enum('inbound','outbound') NOT NULL DEFAULT 'outbound',
	`durationMs` int DEFAULT 0,
	`transcript` text,
	`transcriptObject` json,
	`callSummary` text,
	`userSentiment` enum('Positive','Negative','Neutral','Unknown') DEFAULT 'Unknown',
	`callSuccessful` boolean,
	`inVoicemail` boolean,
	`recordingUrl` text,
	`latencyMetrics` json,
	`cost` int NOT NULL DEFAULT 0,
	`disconnectionReason` varchar(100),
	`startTimestamp` timestamp,
	`endTimestamp` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `calls_id` PRIMARY KEY(`id`),
	CONSTRAINT `calls_internalCallId_unique` UNIQUE(`internalCallId`)
);
--> statement-breakpoint
CREATE TABLE `campaigns` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`status` enum('draft','active','paused','completed','cancelled') NOT NULL DEFAULT 'draft',
	`agentConfig` json,
	`internalAgentId` varchar(255),
	`fromNumber` varchar(20),
	`totalLeads` int NOT NULL DEFAULT 0,
	`completedCalls` int NOT NULL DEFAULT 0,
	`successfulCalls` int NOT NULL DEFAULT 0,
	`failedCalls` int NOT NULL DEFAULT 0,
	`totalCost` int NOT NULL DEFAULT 0,
	`scheduledAt` timestamp,
	`startedAt` timestamp,
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `campaigns_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `leads` (
	`id` int AUTO_INCREMENT NOT NULL,
	`campaignId` int NOT NULL,
	`userId` int NOT NULL,
	`phoneNumber` varchar(20) NOT NULL,
	`customVariables` json,
	`status` enum('pending','calling','completed','failed','skipped') NOT NULL DEFAULT 'pending',
	`callAttempts` int NOT NULL DEFAULT 0,
	`lastCallId` varchar(255),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `leads_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`type` enum('credit','debit','refund') NOT NULL,
	`amount` int NOT NULL,
	`balanceBefore` int NOT NULL,
	`balanceAfter` int NOT NULL,
	`description` text,
	`referenceType` varchar(50),
	`referenceId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `transactions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD `balance` int DEFAULT 0 NOT NULL;