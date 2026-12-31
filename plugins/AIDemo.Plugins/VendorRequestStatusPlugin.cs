using System;
using Microsoft.Xrm.Sdk;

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

        /// <summary>
        /// "New" option of aid_status, from solution/AIDemo/src/Entities/aid_VendorRequest/Entity.xml.
        /// A unit test reads that file and fails if this value drifts from it.
        /// </summary>
        public const int StatusNew = 729140000;

        public void Execute(IServiceProvider serviceProvider)
        {
            if (serviceProvider == null) throw new ArgumentNullException(nameof(serviceProvider));

            var context = (IPluginExecutionContext)serviceProvider.GetService(typeof(IPluginExecutionContext));
            if (context.MessageName != "Create" || context.PrimaryEntityName != EntityName) return;
            if (!context.InputParameters.Contains("Target") || !(context.InputParameters["Target"] is Entity target)) return;

            if (target.Contains(StatusAttribute))
            {
                var tracing = (ITracingService)serviceProvider.GetService(typeof(ITracingService));
                tracing?.Trace("aid_status sent by the caller was overwritten with New ({0}).", StatusNew);
            }
            target[StatusAttribute] = new OptionSetValue(StatusNew);
        }
    }
}
