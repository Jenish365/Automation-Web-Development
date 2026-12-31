using System;
using System.IO;
using System.Linq;
using System.Xml.Linq;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using Microsoft.Xrm.Sdk;
using Moq;

namespace AIDemo.Plugins.Tests
{
    [TestClass]
    public class VendorRequestStatusPluginTests
    {
        // Option values come from the solution files, never typed in by hand.
        private static readonly int NewValue = SolutionStatusOption("New");
        private static readonly int ApprovedValue = SolutionStatusOption("Approved");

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
        }

        [TestMethod]
        public void Create_OnOtherTable_IsIgnored()
        {
            var target = new Entity("contact");
            target["aid_status"] = new OptionSetValue(ApprovedValue);

            Run("Create", "contact", target);

            Assert.AreEqual(ApprovedValue, target.GetAttributeValue<OptionSetValue>("aid_status").Value);
        }

        [TestMethod]
        public void StatusNewConstant_MatchesSolutionFiles()
        {
            Assert.AreEqual(NewValue, VendorRequestStatusPlugin.StatusNew,
                "StatusNew no longer matches the 'New' option in solution/AIDemo Entity.xml.");
        }

        private static Entity Request()
        {
            var e = new Entity("aid_vendorrequest");
            e["aid_title"] = "Invoice INV-2207 still unpaid";
            return e;
        }

        private static void Run(string message, string entityName, Entity target)
        {
            var context = new Mock<IPluginExecutionContext>();
            context.SetupGet(c => c.MessageName).Returns(message);
            context.SetupGet(c => c.PrimaryEntityName).Returns(entityName);
            context.SetupGet(c => c.Stage).Returns(20);
            context.SetupGet(c => c.InputParameters).Returns(new ParameterCollection { { "Target", target } });

            var provider = new Mock<IServiceProvider>();
            provider.Setup(p => p.GetService(typeof(IPluginExecutionContext))).Returns(context.Object);
            provider.Setup(p => p.GetService(typeof(ITracingService))).Returns(new Mock<ITracingService>().Object);

            new VendorRequestStatusPlugin().Execute(provider.Object);
        }

        /// <summary>Reads an aid_status option value from the unpacked AIDemo solution.</summary>
        private static int SolutionStatusOption(string label)
        {
            var dir = new DirectoryInfo(AppDomain.CurrentDomain.BaseDirectory);
            while (dir != null && !Directory.Exists(Path.Combine(dir.FullName, "solution", "AIDemo"))) dir = dir.Parent;
            if (dir == null) throw new InvalidOperationException("Could not find solution/AIDemo above the test output folder.");

            var entityXml = Path.Combine(dir.FullName, "solution", "AIDemo", "src", "Entities", "aid_VendorRequest", "Entity.xml");
            var status = XDocument.Load(entityXml).Descendants("attribute")
                .Single(a => (string)a.Element("LogicalName") == "aid_status");
            var option = status.Descendants("option").Single(o => o.Descendants("label")
                .Any(l => (string)l.Attribute("languagecode") == "1033" && (string)l.Attribute("description") == label));
            return (int)option.Attribute("value");
        }
    }
}
