using System;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using Microsoft.Xrm.Sdk;
using Microsoft.Xrm.Sdk.Messages;
using Microsoft.Xrm.Sdk.Metadata;
using Moq;

namespace AIDemo.Plugins.Tests
{
    [TestClass]
    public class VendorRequestStatusPluginTests
    {
        // Deliberately unusual values: the plug-in must read them from metadata, not assume 100000000.
        private const int NewValue = 482910000;
        private const int InReviewValue = 482910001;
        private const int ApprovedValue = 482910002;
        private const int RejectedValue = 482910003;

        private Mock<IOrganizationService> service;

        [TestInitialize]
        public void Init()
        {
            VendorRequestStatusPlugin.ResetCache();
            service = new Mock<IOrganizationService>();
            service.Setup(s => s.Execute(It.Is<RetrieveAttributeRequest>(r =>
                    r.EntityLogicalName == "aid_vendorrequest" && r.LogicalName == "aid_status")))
                .Returns(StatusMetadata("New", "In Review", "Approved", "Rejected"));
        }

        [TestMethod]
        public void Create_WithStatusApproved_IsSavedAsNew()
        {
            var target = Request();
            target["aid_status"] = new OptionSetValue(ApprovedValue);

            Run("Create", "aid_vendorrequest", target);

            Assert.AreEqual(NewValue, target.GetAttributeValue<OptionSetValue>("aid_status").Value);
        }

        [TestMethod]
        public void Create_WithoutStatus_IsSavedAsNew()
        {
            var target = Request();

            Run("Create", "aid_vendorrequest", target);

            Assert.AreEqual(NewValue, target.GetAttributeValue<OptionSetValue>("aid_status").Value);
        }

        [TestMethod]
        public void Update_IsIgnored()
        {
            var target = Request();
            target["aid_status"] = new OptionSetValue(ApprovedValue);

            Run("Update", "aid_vendorrequest", target);

            Assert.AreEqual(ApprovedValue, target.GetAttributeValue<OptionSetValue>("aid_status").Value);
            service.Verify(s => s.Execute(It.IsAny<OrganizationRequest>()), Times.Never, "no metadata call on Update");
        }

        [TestMethod]
        public void Create_OnOtherTable_IsIgnored()
        {
            var target = new Entity("contact");
            target["aid_status"] = new OptionSetValue(ApprovedValue);

            Run("Create", "contact", target);

            Assert.AreEqual(ApprovedValue, target.GetAttributeValue<OptionSetValue>("aid_status").Value);
            service.Verify(s => s.Execute(It.IsAny<OrganizationRequest>()), Times.Never);
        }

        [TestMethod]
        public void Create_WhenNewOptionMissing_BlocksTheCreate()
        {
            service.Setup(s => s.Execute(It.IsAny<RetrieveAttributeRequest>()))
                .Returns(StatusMetadata("Open", "Approved"));
            var target = Request();
            target["aid_status"] = new OptionSetValue(ApprovedValue);

            Assert.ThrowsException<InvalidPluginExecutionException>(() => Run("Create", "aid_vendorrequest", target));
        }

        private static Entity Request()
        {
            var e = new Entity("aid_vendorrequest");
            e["aid_title"] = "Invoice INV-2207 still unpaid";
            return e;
        }

        private void Run(string message, string entityName, Entity target)
        {
            var context = new Mock<IPluginExecutionContext>();
            context.SetupGet(c => c.MessageName).Returns(message);
            context.SetupGet(c => c.PrimaryEntityName).Returns(entityName);
            context.SetupGet(c => c.Stage).Returns(20);
            context.SetupGet(c => c.InputParameters).Returns(new ParameterCollection { { "Target", target } });

            var factory = new Mock<IOrganizationServiceFactory>();
            factory.Setup(f => f.CreateOrganizationService(It.IsAny<Guid?>())).Returns(service.Object);

            var provider = new Mock<IServiceProvider>();
            provider.Setup(p => p.GetService(typeof(IPluginExecutionContext))).Returns(context.Object);
            provider.Setup(p => p.GetService(typeof(IOrganizationServiceFactory))).Returns(factory.Object);
            provider.Setup(p => p.GetService(typeof(ITracingService))).Returns(new Mock<ITracingService>().Object);

            new VendorRequestStatusPlugin().Execute(provider.Object);
        }

        private static RetrieveAttributeResponse StatusMetadata(params string[] labels)
        {
            var values = new[] { NewValue, InReviewValue, ApprovedValue, RejectedValue };
            var optionSet = new OptionSetMetadata();
            for (int i = 0; i < labels.Length; i++)
                optionSet.Options.Add(new OptionMetadata(new Label(labels[i], 1033), values[i]));

            var response = new RetrieveAttributeResponse();
            response.Results["AttributeMetadata"] = new PicklistAttributeMetadata("aid_status") { OptionSet = optionSet };
            return response;
        }
    }
}
