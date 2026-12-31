using System;
using System.Linq;
using Microsoft.Xrm.Sdk;
using Microsoft.Xrm.Sdk.Messages;
using Microsoft.Xrm.Sdk.Metadata;

namespace AIDemo.Plugins
{
    /// <summary>
    /// Register: Create of aid_vendorrequest, PreOperation (stage 20), synchronous.
    /// Forces aid_status to "New" on every create, whatever the caller sent (PLAN.md section 7).
    /// Updates are ignored so staff can still change Status later.
    /// </summary>
    public class VendorRequestStatusPlugin : IPlugin
    {
        public const string EntityName = "aid_vendorrequest";
        public const string StatusAttribute = "aid_status";
        public const string NewLabel = "New";
        private const int EnglishLcid = 1033;

        // Option values never change once created, so one metadata lookup per AppDomain is enough.
        private static readonly object CacheLock = new object();
        private static int? cachedNewValue;

        public void Execute(IServiceProvider serviceProvider)
        {
            if (serviceProvider == null) throw new ArgumentNullException(nameof(serviceProvider));

            var context = (IPluginExecutionContext)serviceProvider.GetService(typeof(IPluginExecutionContext));
            if (context.MessageName != "Create" || context.PrimaryEntityName != EntityName) return;
            if (!context.InputParameters.Contains("Target") || !(context.InputParameters["Target"] is Entity target)) return;

            var factory = (IOrganizationServiceFactory)serviceProvider.GetService(typeof(IOrganizationServiceFactory));
            var tracing = (ITracingService)serviceProvider.GetService(typeof(ITracingService));
            // System context so the lookup works whatever privileges the caller has.
            var service = factory.CreateOrganizationService(null);

            int newValue = GetNewOptionValue(service);
            if (target.Contains(StatusAttribute))
                tracing?.Trace("aid_status sent by caller was overwritten with New ({0}).", newValue);
            target[StatusAttribute] = new OptionSetValue(newValue);
        }

        /// <summary>Reads the real value of the "New" option from Dataverse metadata. Never guesses.</summary>
        internal static int GetNewOptionValue(IOrganizationService service)
        {
            lock (CacheLock)
            {
                if (cachedNewValue.HasValue) return cachedNewValue.Value;

                var response = (RetrieveAttributeResponse)service.Execute(new RetrieveAttributeRequest
                {
                    EntityLogicalName = EntityName,
                    LogicalName = StatusAttribute,
                    RetrieveAsIfPublished = false,
                });

                var options = (response.AttributeMetadata as PicklistAttributeMetadata)?.OptionSet?.Options;
                var match = options?.FirstOrDefault(o =>
                    o.Value.HasValue &&
                    o.Label?.LocalizedLabels != null &&
                    o.Label.LocalizedLabels.Any(l => l.LanguageCode == EnglishLcid &&
                        string.Equals(l.Label, NewLabel, StringComparison.OrdinalIgnoreCase)));

                // Block the create rather than save a wrong (possibly caller-chosen) status.
                if (match == null)
                    throw new InvalidPluginExecutionException(
                        $"Cannot save the request: the '{NewLabel}' option of {EntityName}.{StatusAttribute} was not found.");

                cachedNewValue = match.Value.Value;
                return cachedNewValue.Value;
            }
        }

        /// <summary>Test hook only: clears the per-AppDomain cache.</summary>
        public static void ResetCache()
        {
            lock (CacheLock) cachedNewValue = null;
        }
    }
}
